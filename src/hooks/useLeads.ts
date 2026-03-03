import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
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
});

export const useLeads = () => {
  const { user } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLeads = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: true });

    if (error) {
      toast.error("Failed to load leads");
      console.error(error);
    } else {
      setLeads((data || []).map(mapRow));
    }
    setLoading(false);
  }, [user]);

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
        })
        .select()
        .single();

      if (error) {
        toast.error("Failed to add lead");
        return null;
      }
      const newLead = mapRow(data);
      setLeads((prev) => [...prev, newLead]);
      return newLead;
    },
    [user]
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
      }));

      const { data, error } = await supabase.from("leads").insert(rows).select();
      if (error) {
        toast.error("Failed to import leads");
        return;
      }
      setLeads((prev) => [...prev, ...(data || []).map(mapRow)]);
      toast.success(`Imported ${data?.length || 0} leads`);
    },
    [user]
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
        toast.error("Failed to update lead");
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
      toast.error("Failed to delete lead");
      return false;
    }
    setLeads((prev) => prev.filter((l) => l.id !== id));
    toast.success("Lead deleted");
    return true;
  }, []);

  const deleteLeads = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const { error } = await supabase.from("leads").delete().in("id", ids);
    if (error) {
      toast.error("Failed to delete leads");
      return;
    }
    setLeads((prev) => prev.filter((l) => !ids.includes(l.id)));
    toast.success(`Deleted ${ids.length} leads`);
  }, []);

  return { leads, loading, addLead, importLeads, updateLead, updateLeadLocal, fetchLeads, deleteLead, deleteLeads };
};
