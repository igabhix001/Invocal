import { useState, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Lead } from "@/components/LeadsTable";
import { toast } from "sonner";

export interface DialerStatus {
  isDialing: boolean;
  currentIndex: number;
  totalLeads: number;
  currentLead: Lead | null;
  callsCompleted: number;
  callsFailed: number;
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
  });

  const abortRef = useRef(false);

  const dialLead = async (lead: Lead): Promise<boolean> => {
    if (!lead.phone) return false;

    try {
      const { data, error } = await supabase.functions.invoke("retell-call", {
        body: {
          phone_number: lead.phone,
          metadata: {
            lead_id: lead.id,
            lead_name: `${lead.firstName} ${lead.lastName}`.trim(),
          },
        },
      });

      if (error || data?.error) {
        console.error("Call failed for", lead.phone, error || data?.error);
        return false;
      }

      // Save call record to DB
      const call = data?.call;
      if (call) {
        await supabase.from("calls").insert({
          lead_id: lead.id,
          transcript: call.transcript || "",
          recording_url: call.recording_url || "",
          duration_seconds: call.duration_seconds || 0,
          detected_intent: call.call_analysis?.custom_analysis_data?.intent || null,
          sentiment_score: call.call_analysis?.custom_analysis_data?.sentiment
            ? Math.round(call.call_analysis.custom_analysis_data.sentiment * 100)
            : null,
        });

        // Update lead status
        onLeadStatusUpdate?.(lead.id, "status", "Called");
      }

      return true;
    } catch (err) {
      console.error("Dial error:", err);
      return false;
    }
  };

  const startDialing = useCallback(async (leads: Lead[]) => {
    // Filter only callable leads (have phone, consent, and are waiting)
    const callable = leads.filter(
      (l) => l.phone && l.consent && l.status !== "Called" && l.status !== "Do Not Call"
    );

    if (callable.length === 0) {
      toast.info("No callable contacts in current view. Check filters, consent, and status.");
      return;
    }

    abortRef.current = false;
    toast.success(`Auto-dialer started — ${callable.length} contacts to call`);

    setStatus({
      isDialing: true,
      currentIndex: 0,
      totalLeads: callable.length,
      currentLead: callable[0],
      callsCompleted: 0,
      callsFailed: 0,
    });

    let completed = 0;
    let failed = 0;

    for (let i = 0; i < callable.length; i++) {
      if (abortRef.current) {
        toast.info(`Auto-dialer stopped after ${completed} calls`);
        break;
      }

      const lead = callable[i];
      setStatus((prev) => ({
        ...prev,
        currentIndex: i,
        currentLead: lead,
      }));

      const success = await dialLead(lead);
      if (success) {
        completed++;
      } else {
        failed++;
      }

      setStatus((prev) => ({
        ...prev,
        callsCompleted: completed,
        callsFailed: failed,
      }));
    }

    setStatus((prev) => ({
      ...prev,
      isDialing: false,
      currentLead: null,
    }));

    if (!abortRef.current) {
      toast.success(`Auto-dialer finished — ${completed} completed, ${failed} failed`);
    }
  }, [onLeadStatusUpdate]);

  const stopDialing = useCallback(() => {
    abortRef.current = true;
    setStatus((prev) => ({ ...prev, isDialing: false }));
  }, []);

  return { status, startDialing, stopDialing };
};
