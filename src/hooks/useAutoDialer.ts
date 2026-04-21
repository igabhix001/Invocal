import { useState, useRef, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Lead } from "@/components/LeadsTable";
import { toast } from "sonner";

export type DialerMode = "sequential" | "power";

/* ─── Configurable concurrency cap (Retell plan limit) ─── */
const MAX_CONCURRENT_CALLS = 20;

export interface DialerStatus {
  isDialing: boolean;
  currentIndex: number;
  totalLeads: number;
  currentLead: Lead | null;
  callsCompleted: number;
  callsFailed: number;
  mode: DialerMode;
}

export const useAutoDialer = (
  onLeadStatusUpdate?: (leadId: string, field: string, value: string) => void,
) => {
  const [status, setStatus] = useState<DialerStatus>({
    isDialing: false,
    currentIndex: 0,
    totalLeads: 0,
    currentLead: null,
    callsCompleted: 0,
    callsFailed: 0,
    mode: "sequential",
  });

  const abortRef = useRef(false);

  // Abort dialer on unmount (e.g. navigating away)
  useEffect(() => {
    return () => { abortRef.current = true; };
  }, []);

  /* ─── Check how many calls are currently active ─── */
  const getActiveConcurrency = async (): Promise<number> => {
    const { count, error } = await supabase
      .from("active_calls")
      .select("id", { count: "exact", head: true });
    if (error) {
      console.warn("Could not check active calls count:", error.message);
      return 0;
    }
    return count ?? 0;
  };

  /* ─── Wait until concurrency drops below the cap ─── */
  const waitForConcurrencySlot = async (needed = 1): Promise<boolean> => {
    const maxWaitMs = 60_000;
    const pollIntervalMs = 3_000;
    const start = Date.now();

    while (Date.now() - start < maxWaitMs) {
      if (abortRef.current) return false;
      const active = await getActiveConcurrency();
      if (active + needed <= MAX_CONCURRENT_CALLS) return true;

      console.log(
        `Concurrency ${active}/${MAX_CONCURRENT_CALLS} — waiting for slot…`
      );
      await new Promise((r) => setTimeout(r, pollIntervalMs));
    }

    console.warn("Timed out waiting for concurrency slot");
    return false;
  };

  const dialLead = async (lead: Lead): Promise<{ success: boolean; callId?: string }> => {
    if (!lead.phone) return { success: false };

    try {
      // Set status to Calling before the call starts
      onLeadStatusUpdate?.(lead.id, "status", "Calling");

      // Include user JWT for functions with verify_jwt enabled
      const { data: sessionData } = await supabase.auth.getSession();
      const jwt = sessionData?.session?.access_token;

      const { data, error } = await supabase.functions.invoke("retell-call", {
        body: {
          phone_number: lead.phone,
          metadata: {
            lead_id: lead.id,
            lead_name: `${lead.firstName} ${lead.lastName}`.trim(),
          },
        },
        headers: jwt ? { Authorization: `Bearer ${jwt}` } : undefined,
      });

      if (error || data?.error) {
        console.error("Call failed for", lead.phone, error || data?.error);
        onLeadStatusUpdate?.(lead.id, "status", "Failed");
        return { success: false };
      }

      const call = data?.call;
      if (call) {
        await supabase.from("calls").insert({
          lead_id: lead.id,
          transcript: "",
          recording_url: "",
          duration_seconds: 0,
          detected_intent: null,
          sentiment_score: null,
          retell_call_id: call.call_id || null,
          call_status: "initiated",
        });
      }

      return { success: true, callId: call?.call_id };
    } catch (err) {
      console.error("Dial error:", err);
      return { success: false };
    }
  };

  const cancelCall = async (callId: string) => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const jwt = sessionData?.session?.access_token;
      await supabase.functions.invoke("retell-cancel-call", {
        body: { call_id: callId },
        headers: jwt ? { Authorization: `Bearer ${jwt}` } : undefined,
      });
    } catch (err) {
      console.error("Cancel call error:", err);
    }
  };

  const startDialing = useCallback(async (leads: Lead[], mode: DialerMode = "sequential", concurrency = 3) => {
    const callable = leads.filter(
      (l) => l.phone && l.consent && l.status !== "Called" && l.status !== "Do Not Call"
    );

    if (callable.length === 0) {
      toast.info("No callable contacts in current view. Check filters, consent, and status.");
      return;
    }

    abortRef.current = false;
    toast.success(`Auto-dialer started (${mode}) — ${callable.length} contacts`);

    setStatus({
      isDialing: true,
      currentIndex: 0,
      totalLeads: callable.length,
      currentLead: callable[0],
      callsCompleted: 0,
      callsFailed: 0,
      mode,
    });

    let completed = 0;
    let failed = 0;

    if (mode === "sequential") {
      for (let i = 0; i < callable.length; i++) {
        if (abortRef.current) break;

        // Wait for a concurrency slot before dialing
        const hasSlot = await waitForConcurrencySlot(1);
        if (!hasSlot || abortRef.current) break;

        const lead = callable[i];
        setStatus((prev) => ({ ...prev, currentIndex: i, currentLead: lead }));
        const result = await dialLead(lead);
        if (result.success) completed++;
        else failed++;
        setStatus((prev) => ({ ...prev, callsCompleted: completed, callsFailed: failed }));
      }
    } else {
      // Power dialer: dial N leads simultaneously, first answered wins, cancel the rest
      // Clamp concurrency to remaining slots
      for (let i = 0; i < callable.length; i += concurrency) {
        if (abortRef.current) break;

        // Wait for enough concurrency slots
        const hasSlot = await waitForConcurrencySlot(Math.min(concurrency, callable.length - i));
        if (!hasSlot || abortRef.current) break;

        const batch = callable.slice(i, i + concurrency);
        setStatus((prev) => ({ ...prev, currentIndex: i, currentLead: batch[0] }));

        // Dial all in batch simultaneously
        const results = await Promise.all(batch.map((lead) => dialLead(lead)));

        // Find first successful call and cancel the rest
        const successIndices = results
          .map((r, idx) => (r.success ? idx : -1))
          .filter((idx) => idx >= 0);

        if (successIndices.length > 1) {
          // Keep the first, cancel the rest
          const toCancel = successIndices.slice(1);
          await Promise.all(
            toCancel
              .filter((idx) => results[idx].callId)
              .map((idx) => cancelCall(results[idx].callId!))
          );
        }

        completed += successIndices.length > 0 ? 1 : 0;
        failed += successIndices.length === 0 ? batch.length : batch.length - 1;

        setStatus((prev) => ({ ...prev, callsCompleted: completed, callsFailed: failed }));

        // Brief pause between batches in power mode
        if (i + concurrency < callable.length && !abortRef.current) {
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    }

    setStatus((prev) => ({ ...prev, isDialing: false, currentLead: null }));

    if (!abortRef.current) {
      toast.success(`Auto-dialer finished — ${completed} completed, ${failed} failed`);
    } else {
      toast.info(`Auto-dialer stopped after ${completed} calls`);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onLeadStatusUpdate]);

  const stopDialing = useCallback(() => {
    abortRef.current = true;
    setStatus((prev) => ({ ...prev, isDialing: false }));
  }, []);

  return { status, startDialing, stopDialing };
};
