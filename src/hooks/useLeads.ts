import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useSubAccount } from "@/hooks/useSubAccount";
import type { Lead } from "@/components/LeadsTable";
import { toast } from "sonner";

// Map DB row to Lead
const mapRow = (row: any): Lead => ({
  id: row.id,
  firstName: row.first_name,
  lastName: row.last_name || "",
  phone: row.phone,
  reason: row.reason || "",
  consent: row.consent ?? true,
  status: row.status,
  reached: row.reached || "",
  interested: row.interested || "",
  timePreference: row.time_preference || "",
  followUp: row.follow_up || "",
  note: row.note || "",
  source: row.source || "manual",
  aiScore: row.ai_score ?? null,
  aiSummary: row.ai_summary ?? null,
  // These will be enriched after fetching calls
  lastCallIntent: null,
  lastCallSentiment: null,
  lastCallDate: null,
});

// Fetch all rows in pages of 1000, optionally filtered by sub_account_id
async function fetchAllLeads(subAccountId: string | null) {
  const PAGE_SIZE = 1000;
  let allData: any[] = [];
  let from = 0;
  let done = false;

  while (!done) {
    let query = supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (subAccountId) {
      query = query.eq("sub_account_id", subAccountId);
    }

    const { data, error } = await query;

    if (error) throw error;
    if (!data || data.length === 0) {
      done = true;
    } else {
      allData = allData.concat(data);
      if (data.length < PAGE_SIZE) done = true;
      else from += PAGE_SIZE;
    }
  }
  return allData;
}

export const useLeads = () => {
  const { user } = useAuth();
  const { activeSubAccountId } = useSubAccount();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLeads = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const data = await fetchAllLeads(activeSubAccountId);
      const mappedLeads = (data || []).map(mapRow);

      // Fetch last call data for all leads to enrich with intent/sentiment/date
      const leadIds = mappedLeads.map(l => l.id);
      // Fetch in batches of 500 lead IDs
      const callMap: Record<string, { intent: string | null; sentiment: number | null; date: string }> = {};
      for (let i = 0; i < leadIds.length; i += 500) {
        const batch = leadIds.slice(i, i + 500);
        const { data: callData } = await supabase
          .from("calls")
          .select("lead_id, detected_intent, sentiment_score, created_at")
          .in("lead_id", batch)
          .order("created_at", { ascending: false });

        if (callData) {
          for (const c of callData) {
            // Only keep the most recent call per lead
            if (!callMap[c.lead_id]) {
              callMap[c.lead_id] = {
                intent: c.detected_intent,
                sentiment: c.sentiment_score,
                date: c.created_at,
              };
            }
          }
        }
      }

      // Enrich leads with call data
      const enrichedLeads = mappedLeads.map(l => ({
        ...l,
        lastCallIntent: callMap[l.id]?.intent || null,
        lastCallSentiment: callMap[l.id]?.sentiment || null,
        lastCallDate: callMap[l.id]?.date || null,
      }));

      setLeads(enrichedLeads);
    } catch (error) {
      toast.error("Failed to load contacts");
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [user, activeSubAccountId]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const addLead = useCallback(
    async (lead: Omit<Lead, "id">) => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("leads")
        .insert({
          user_id: user.id,
          first_name: lead.firstName,
          last_name: lead.lastName,
          phone: lead.phone,
          reason: lead.reason,
          consent: lead.consent,
          status: lead.status,
          reached: lead.reached,
          interested: lead.interested,
          time_preference: lead.timePreference,
          follow_up: lead.followUp,
          note: lead.note,
          ...(activeSubAccountId ? { sub_account_id: activeSubAccountId } : {}),
        })
        .select()
        .single();

      if (error) {
        toast.error("Failed to add contact");
        return null;
      }
      const newLead = mapRow(data);
      setLeads((prev) => [...prev, newLead]);
      return newLead;
    },
    [user, activeSubAccountId]
  );

  const importLeads = useCallback(
    async (newLeads: Omit<Lead, "id">[]) => {
      if (!user) return;
      const rows = newLeads.map((l) => ({
        user_id: user.id,
        first_name: l.firstName,
        last_name: l.lastName,
        phone: l.phone,
        reason: l.reason,
        consent: l.consent,
        status: l.status,
        reached: l.reached,
        interested: l.interested,
        time_preference: l.timePreference,
        follow_up: l.followUp,
        note: l.note,
        ...(activeSubAccountId ? { sub_account_id: activeSubAccountId } : {}),
      }));

      const { data, error } = await supabase.from("leads").insert(rows).select();
      if (error) {
        toast.error("Failed to import contacts");
        return;
      }
      setLeads((prev) => [...prev, ...(data || []).map(mapRow)]);
      toast.success(`Imported ${data?.length || 0} contacts`);
    },
    [user, activeSubAccountId]
  );

  const updateLead = useCallback(
    async (id: string, field: keyof Lead, value: string | boolean) => {
      const fieldMap: Record<string, string> = {
        firstName: "first_name",
        lastName: "last_name",
        timePreference: "time_preference",
        followUp: "follow_up",
      };
      const dbField = fieldMap[field] || field;

      const { error } = await supabase
        .from("leads")
        .update({ [dbField]: value })
        .eq("id", id);

      if (error) {
        toast.error("Failed to update contact");
        return;
      }

      setLeads((prev) =>
        prev.map((l) => (l.id === id ? { ...l, [field]: value } : l))
      );
    },
    []
  );

  const updateLeadLocal = useCallback((id: string, updates: Partial<Lead>) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  }, []);

  const deleteLead = useCallback(async (id: string) => {
    const { error } = await supabase.from("leads").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete contact");
      return false;
    }
    setLeads((prev) => prev.filter((l) => l.id !== id));
    toast.success("Contact deleted");
    return true;
  }, []);

  const deleteLeads = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const { error } = await supabase.from("leads").delete().in("id", ids);
    if (error) {
      toast.error("Failed to delete contacts");
      return;
    }
    setLeads((prev) => prev.filter((l) => !ids.includes(l.id)));
    toast.success(`Deleted ${ids.length} contacts`);
  }, []);

  return { leads, loading, addLead, importLeads, updateLead, updateLeadLocal, fetchLeads, deleteLead, deleteLeads };
};
