import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useOrgId } from "@/hooks/useOrgId";
import { toast } from "sonner";

export interface CallRecord {
  id: string;
  leadId: string;
  transcript: string;
  recordingUrl: string;
  durationSeconds: number;
  createdAt: string;
}

export const useCalls = () => {
  const { orgId } = useOrgId();
  const [calls, setCalls] = useState<CallRecord[]>([]);

  const fetchCallsForLead = useCallback(async (leadId: string) => {
    const { data, error } = await supabase
      .from("calls")
      .select("*")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      return [];
    }

    const mapped = (data || []).map((r) => ({
      id: r.id,
      leadId: r.lead_id,
      transcript: r.transcript || "",
      recordingUrl: r.recording_url || "",
      durationSeconds: r.duration_seconds || 0,
      createdAt: r.created_at,
    }));
    return mapped;
  }, []);

  const addCall = useCallback(
    async (leadId: string, transcript: string, durationSeconds: number, recordingUrl?: string) => {
      const { data, error } = await supabase
        .from("calls")
        .insert({
          lead_id: leadId,
          transcript,
          duration_seconds: durationSeconds,
          recording_url: recordingUrl || "",
          org_id: orgId,
        })
        .select()
        .single();

      if (error) {
        toast.error("Failed to save call record");
        return null;
      }

      const record: CallRecord = {
        id: data.id,
        leadId: data.lead_id,
        transcript: data.transcript || "",
        recordingUrl: data.recording_url || "",
        durationSeconds: data.duration_seconds || 0,
        createdAt: data.created_at,
      };

      setCalls((prev) => [record, ...prev]);
      return record;
    },
    [orgId]
  );

  return { calls, setCalls, fetchCallsForLead, addCall };
};
