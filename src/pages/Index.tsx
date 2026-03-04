import { useState, useCallback, useRef, useMemo } from "react";
import { useAutoDialer } from "@/hooks/useAutoDialer";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DashboardLayout from "@/components/DashboardLayout";
import LeadsTable from "@/components/LeadsTable";
import LeadsFilter from "@/components/LeadsFilter";
import AnalyticsBar from "@/components/AnalyticsBar";
import CallTranscriptDialog from "@/components/CallTranscriptDialog";
import AIChatPanel from "@/components/AIChatPanel";
import CsvImport from "@/components/CsvImport";
import { useLeads } from "@/hooks/useLeads";
import { useCalls } from "@/hooks/useCalls";
import { supabase } from "@/integrations/supabase/client";
import type { Lead } from "@/components/LeadsTable";
import type { CallRecord } from "@/hooks/useCalls";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sparkles, Upload, Phone } from "lucide-react";

const Index = () => {
  const { leads, loading, addLead, importLeads, updateLead, updateLeadLocal, deleteLeads } = useLeads();
  const { fetchCallsForLead } = useCalls();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [consentFilter, setConsentFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [listFilter, setListFilter] = useState("all");

  const [transcriptLead, setTranscriptLead] = useState<Lead | null>(null);
  const [transcriptCalls, setTranscriptCalls] = useState<CallRecord[]>([]);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [importPickerOpen, setImportPickerOpen] = useState(false);
  const [importListId, setImportListId] = useState("");

  const autoDialer = useAutoDialer((id, field, value) => updateLead(id, field as keyof Lead, value));

  // Fetch lists and list members
  const { data: lists } = useQuery({
    queryKey: ["contact-lists"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contact_lists").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: listMembers } = useQuery({
    queryKey: ["list-members"],
    queryFn: async () => {
      const { data, error } = await supabase.from("list_members").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Fetch tags and lead_tags
  const { data: tags } = useQuery({
    queryKey: ["tags"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tags").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: leadTags } = useQuery({
    queryKey: ["lead-tags"],
    queryFn: async () => {
      const { data, error } = await supabase.from("lead_tags").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Build lead → list names map
  const leadListMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    if (!listMembers || !lists) return map;
    for (const m of listMembers) {
      const listName = lists.find(l => l.id === m.list_id)?.name;
      if (listName) {
        if (!map[m.lead_id]) map[m.lead_id] = [];
        map[m.lead_id].push(listName);
      }
    }
    return map;
  }, [listMembers, lists]);

  // Build lead → tags map
  const leadTagMap = useMemo(() => {
    const map: Record<string, { id: string; name: string; color: string }[]> = {};
    if (!leadTags || !tags) return map;
    for (const lt of leadTags) {
      const tag = tags.find(t => t.id === lt.tag_id);
      if (tag) {
        if (!map[lt.lead_id]) map[lt.lead_id] = [];
        map[lt.lead_id].push({ id: tag.id, name: tag.name, color: tag.color || "blue" });
      }
    }
    return map;
  }, [leadTags, tags]);

  const allTags = useMemo(() => (tags || []).map(t => ({ id: t.id, name: t.name, color: t.color || "blue" })), [tags]);
  const availableLists = useMemo(() => (lists || []).map(l => ({ id: l.id, name: l.name })), [lists]);

  const assignToList = useMutation({
    mutationFn: async ({ leadIds, listId }: { leadIds: string[]; listId: string }) => {
      const existing = (listMembers || []).filter(m => m.list_id === listId).map(m => m.lead_id);
      const newMembers = leadIds.filter(id => !existing.includes(id)).map(id => ({ list_id: listId, lead_id: id }));
      if (newMembers.length === 0) { toast.info("All selected leads are already in this list."); return 0; }
      const { error } = await supabase.from("list_members").insert(newMembers);
      if (error) throw error;
      return newMembers.length;
    },
    onSuccess: (count) => {
      if (count) {
        qc.invalidateQueries({ queryKey: ["list-members"] });
        toast.success(`Added ${count} leads to list`);
      }
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Toggle a single tag on a lead
  const toggleTag = useCallback(async (leadId: string, tagId: string, assigned: boolean) => {
    if (assigned) {
      const { error } = await supabase.from("lead_tags").insert({ lead_id: leadId, tag_id: tagId });
      if (error) { toast.error("Failed to assign tag"); return; }
    } else {
      const { error } = await supabase.from("lead_tags").delete().eq("lead_id", leadId).eq("tag_id", tagId);
      if (error) { toast.error("Failed to remove tag"); return; }
    }
    qc.invalidateQueries({ queryKey: ["lead-tags"] });
  }, [qc]);

  // Bulk assign tag
  const bulkAssignTag = useCallback(async (leadIds: string[], tagId: string) => {
    const existingSet = new Set((leadTags || []).filter(lt => lt.tag_id === tagId).map(lt => lt.lead_id));
    const newRows = leadIds.filter(id => !existingSet.has(id)).map(id => ({ lead_id: id, tag_id: tagId }));
    if (newRows.length === 0) { toast.info("All selected leads already have this tag."); return; }
    const { error } = await supabase.from("lead_tags").insert(newRows);
    if (error) { toast.error("Failed to assign tag"); return; }
    qc.invalidateQueries({ queryKey: ["lead-tags"] });
    toast.success(`Tagged ${newRows.length} leads`);
  }, [leadTags, qc]);

  // Build set of lead IDs that have the selected tag
  const tagFilteredIds = useMemo(() => {
    if (tagFilter === "all" || !leadTags) return null;
    return new Set(leadTags.filter(lt => lt.tag_id === tagFilter).map(lt => lt.lead_id));
  }, [tagFilter, leadTags]);

  // Build set of lead IDs in the selected list
  const listFilteredIds = useMemo(() => {
    if (listFilter === "all" || !listMembers) return null;
    return new Set(listMembers.filter(m => m.list_id === listFilter).map(m => m.lead_id));
  }, [listFilter, listMembers]);

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      const matchesSearch =
        !search ||
        `${lead.firstName} ${lead.lastName} ${lead.phone} ${lead.reason} ${lead.note}`
          .toLowerCase()
          .includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || lead.status === statusFilter;
      const matchesConsent =
        consentFilter === "all" ||
        (consentFilter === "true" ? lead.consent : !lead.consent);
      const matchesTag = !tagFilteredIds || tagFilteredIds.has(lead.id);
      const matchesList = !listFilteredIds || listFilteredIds.has(lead.id);
      return matchesSearch && matchesStatus && matchesConsent && matchesTag && matchesList;
    });
  }, [leads, search, statusFilter, consentFilter, tagFilteredIds, listFilteredIds]);

  const handleViewTranscript = useCallback(async (lead: Lead) => {
    const calls = await fetchCallsForLead(lead.id);
    setTranscriptLead(lead);
    setTranscriptCalls(calls);
    setTranscriptOpen(true);
  }, [fetchCallsForLead]);

  const inListsCount = useMemo(() => new Set((listMembers || []).map(m => m.lead_id)).size, [listMembers]);

  if (loading) {
    return (
      <DashboardLayout title="Contacts">
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Loading contacts...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const headerActions = (
    <div className="flex items-center gap-2">
      <Button
        variant={autoDialer.status.isDialing ? "destructive" : "default"}
        size="sm"
        className="gap-1.5"
        onClick={() => {
          if (autoDialer.status.isDialing) {
            autoDialer.stopDialing();
          } else {
            autoDialer.startDialing(filteredLeads);
          }
        }}
      >
        {autoDialer.status.isDialing ? (
          <>
            <span className="h-2.5 w-2.5 rounded-full bg-primary-foreground animate-pulse" />
            Stop ({autoDialer.status.callsCompleted}/{autoDialer.status.totalLeads})
          </>
        ) : (
          <>
            <Phone className="h-4 w-4" />
            Start Calling
          </>
        )}
      </Button>
      {importListId ? (
        <CsvImport listId={importListId} onComplete={() => { qc.invalidateQueries({ queryKey: ["list-members"] }); setImportListId(""); }} />
      ) : (
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setImportPickerOpen(true)}>
          <Upload className="h-4 w-4" />
          Import CSV
        </Button>
      )}
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowAI(!showAI)}>
        <Sparkles className="h-4 w-4" />
        {showAI ? "Hide AI" : "AI Assistant"}
      </Button>
    </div>
  );

  return (
    <DashboardLayout title="Contacts" subtitle={`${leads.length} total contacts · ${inListsCount} in lists`} actions={headerActions}>
      <AnalyticsBar leads={leads} />
      {autoDialer.status.isDialing && autoDialer.status.currentLead && (
        <div className="flex items-center gap-3 px-4 py-2 bg-primary/10 border-b border-primary/20 text-sm">
          <Phone className="h-4 w-4 text-primary animate-pulse" />
          <span className="font-medium">
            Calling {autoDialer.status.currentLead.firstName} {autoDialer.status.currentLead.lastName}
          </span>
          <span className="text-muted-foreground">({autoDialer.status.currentLead.phone})</span>
          <span className="ml-auto text-muted-foreground">
            {autoDialer.status.callsCompleted + autoDialer.status.callsFailed + 1} of {autoDialer.status.totalLeads}
          </span>
        </div>
      )}
      <div className="flex items-center gap-3 px-4 py-2.5 bg-card border-b border-border flex-wrap">
        <LeadsFilter
          search={search} onSearchChange={setSearch}
          statusFilter={statusFilter} onStatusFilterChange={setStatusFilter}
          consentFilter={consentFilter} onConsentFilterChange={setConsentFilter}
          tagFilter={tagFilter} onTagFilterChange={setTagFilter}
          availableTags={allTags}
          listFilter={listFilter} onListFilterChange={setListFilter}
          availableLists={availableLists}
        />
      </div>

      <div className="flex flex-1 overflow-hidden">
        <LeadsTable
          leads={filteredLeads}
          leadListMap={leadListMap}
          availableLists={availableLists}
          onAssignToList={(leadIds, listId) => assignToList.mutate({ leadIds, listId })}
          leadTagMap={leadTagMap}
          allTags={allTags}
          onToggleTag={toggleTag}
          onBulkAssignTag={bulkAssignTag}
          onUpdateLead={(id, field, value) => {
            if (field === "consent") {
              updateLead(id, field, value === "true");
            } else {
              updateLead(id, field, value);
            }
          }}
          onViewTranscript={handleViewTranscript}
          onLeadClick={(lead) => navigate(`/leads/${lead.id}`)}
          onAddLead={(lead) => addLead(lead)}
          onDeleteLeads={deleteLeads}
        />

        {showAI && (
          <div className="w-[380px] h-full shrink-0 border-l border-border">
            <AIChatPanel onClose={() => setShowAI(false)} />
          </div>
        )}
      </div>

      <CallTranscriptDialog open={transcriptOpen} onOpenChange={setTranscriptOpen} lead={transcriptLead} calls={transcriptCalls} />

      {/* Import CSV — pick list first */}
      <Dialog open={importPickerOpen} onOpenChange={setImportPickerOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Select a list for CSV import</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Imported contacts will be added to this list.</p>
          <Select value={importListId} onValueChange={setImportListId}>
            <SelectTrigger><SelectValue placeholder="Select a list" /></SelectTrigger>
            <SelectContent>
              {(lists || []).map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {(!lists || lists.length === 0) && <p className="text-xs text-muted-foreground">No lists yet. Create one on the Lists page first.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setImportPickerOpen(false); setImportListId(""); }}>Cancel</Button>
            <Button disabled={!importListId} onClick={() => setImportPickerOpen(false)}>Continue</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Index;
