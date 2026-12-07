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
  email: row.email || "",
  companyName: row.company_name || "",
  title: row.title || "",
  website: row.website || "",
  companyType: row.company_type || "",
  companyState: row.company_state || "",
  linkedinUrl: row.linkedin_url || "",
  directPhone2: row.direct_phone_2 || "",
  reason: row.reason || "",
  consent: row.consent ?? true,
  status: row.status,
  reached: row.reached || "",
  interested: row.interested || "",
  timePreference: row.time_preference || "",
  followUp: row.follow_up || "",
  note: row.note || "",
  source: row.source || "manual",
  childName: row.child_name || "",
  childAge: row.child_age || "",
  childGender: row.child_gender || "",
  address: row.address || "",
  city: row.city || "",
  state: row.state || "",
  zip: row.zip || "",
  aiScore: row.ai_score ?? null,
  aiSummary: row.ai_summary ?? null,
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
  const { activeSubAccountId, loading: subAccountLoading } = useSubAccount();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLeads = useCallback(async () => {
    if (!user || subAccountLoading) return;
    try {
      setLoading(true);
      const data = await fetchAllLeads(activeSubAccountId);
      const mappedLeads = (data || []).map(mapRow);
      setLeads(mappedLeads);
    } catch (error) {
      toast.error("Failed to load contacts");
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [user, activeSubAccountId, subAccountLoading]);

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
          email: lead.email,
          company_name: lead.companyName,
          title: lead.title,
          website: lead.website,
          company_type: lead.companyType,
          company_state: lead.companyState,
          linkedin_url: lead.linkedinUrl,
          direct_phone_2: lead.directPhone2,
          reason: lead.reason,
          consent: lead.consent,
          status: lead.status,
          reached: lead.reached,
          interested: lead.interested,
          time_preference: lead.timePreference,
          follow_up: lead.followUp,
          note: lead.note,
          child_name: (lead as any).childName || "",
          child_age: (lead as any).childAge || "",
          child_gender: (lead as any).childGender || "",
          address: (lead as any).address || "",
          city: (lead as any).city || "",
          state: (lead as any).state || "",
          zip: (lead as any).zip || "",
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
        email: l.email,
        company_name: l.companyName,
        title: l.title,
        website: l.website,
        company_type: l.companyType,
        company_state: l.companyState,
        linkedin_url: l.linkedinUrl,
        direct_phone_2: l.directPhone2,
        reason: l.reason,
        consent: l.consent,
        status: l.status,
        reached: l.reached,
        interested: l.interested,
        time_preference: l.timePreference,
        follow_up: l.followUp,
        note: l.note,
        child_name: (l as any).childName || "",
        child_age: (l as any).childAge || "",
        child_gender: (l as any).childGender || "",
        address: (l as any).address || "",
        city: (l as any).city || "",
        state: (l as any).state || "",
        zip: (l as any).zip || "",
        ...(activeSubAccountId ? { sub_account_id: activeSubAccountId } : {}),
      }));

      const { data, error } = await supabase.from("leads").insert(rows).select();
      if (error) {
        toast.error("Failed to import contacts");
        return;
      }
      setLeads((prev) => [...prev, ...(data || []).map(mapRow)]);
      toast.success(`Imported ${data?.length || 0} contacts`);

      // Dispatch lead.created event to trigger-engine for auto-triggers/workflows
      if (data && data.length > 0) {
        for (const newLead of data) {
          supabase.functions.invoke("trigger-engine", {
            body: {
              event: "lead.created",
              data: {
                lead_id: newLead.id,
                user_id: newLead.user_id,
                phone: newLead.phone,
                email: newLead.email,
                first_name: newLead.first_name,
                status: newLead.status,
                sub_account_id: newLead.sub_account_id,
              },
            },
          }).catch((err) => console.error("Lead creation trigger error:", err));
        }
      }
    },
    [user, activeSubAccountId]
  );

  const updateLead = useCallback(
    async (id: string, field: keyof Lead, value: string | boolean) => {
      const fieldMap: Record<string, string> = {
        firstName: "first_name",
        lastName: "last_name",
        childName: "child_name",
        childAge: "child_age",
        childGender: "child_gender",
        timePreference: "time_preference",
        followUp: "follow_up",
        companyName: "company_name",
        companyType: "company_type",
        companyState: "company_state",
        linkedinUrl: "linkedin_url",
        directPhone2: "direct_phone_2",
        aiScore: "ai_score",
        aiSummary: "ai_summary",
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

      // Fire trigger-engine for lead.updated / lead.converted
      const updatedLead = leads.find((l) => l.id === id);
      if (updatedLead) {
        const triggerEvent = field === "status" && value === "Converted" ? "lead.converted" : "lead.updated";
        supabase.functions.invoke("trigger-engine", {
          body: {
            event: triggerEvent,
            data: {
              lead_id: id,
              user_id: user?.id,
              phone: updatedLead.phone,
              email: updatedLead.email,
              first_name: updatedLead.firstName,
              status: field === "status" ? String(value) : updatedLead.status,
            },
          },
        }).catch((err) => console.error("Lead update trigger error:", err));
      }
    },
    [leads, user]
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

    const CHUNK_SIZE = 50;
    for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
      const chunk = ids.slice(i, i + CHUNK_SIZE);
      const { error } = await supabase.from("leads").delete().in("id", chunk);

      if (error) {
        toast.error("Failed to delete contacts");
        console.error("Bulk delete failed:", error);
        return;
      }
    }

    setLeads((prev) => prev.filter((l) => !ids.includes(l.id)));
    toast.success(`Deleted ${ids.length} contacts`);
  }, []);

  return { leads, loading, addLead, importLeads, updateLead, updateLeadLocal, fetchLeads, deleteLead, deleteLeads };
};
