import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useAutoDialer } from "@/hooks/useAutoDialer";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import LeadsTable from "@/components/LeadsTable";
import LeadsFilter from "@/components/LeadsFilter";
import { Checkbox } from "@/components/ui/checkbox";
import AnalyticsBar from "@/components/AnalyticsBar";
import CallTranscriptDialog from "@/components/CallTranscriptDialog";
import AIChatPanel from "@/components/AIChatPanel";
import CsvImport from "@/components/CsvImport";
import { useLeads } from "@/hooks/useLeads";
import { useCalls } from "@/hooks/useCalls";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Lead } from "@/components/LeadsTable";
import type { CallRecord } from "@/hooks/useCalls";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sparkles, Upload, Phone, Download, Save, BookmarkCheck, Trash2, X } from "lucide-react";

const Index = () => {
  const { leads, loading, addLead, importLeads, updateLead, updateLeadLocal, deleteLeads } = useLeads();
  const { fetchCallsForLead } = useCalls();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [consentFilter, setConsentFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [listFilter, setListFilter] = useState("all");
  const [aiScoreRange, setAiScoreRange] = useState<[number | null, number | null]>([null, null]);
  const [sentimentRange, setSentimentRange] = useState<[number | null, number | null]>([null, null]);
  const [sourceFilter, setSourceFilter] = useState("all");
  const [dateRange, setDateRange] = useState<[Date | null, Date | null]>([null, null]);

  const [transcriptLead, setTranscriptLead] = useState<Lead | null>(null);
  const [transcriptCalls, setTranscriptCalls] = useState<CallRecord[]>([]);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [importPickerOpen, setImportPickerOpen] = useState(false);
  const [importListId, setImportListId] = useState("");
  const [presetName, setPresetName] = useState("");
  const [presets, setPresets] = useState<any[]>([]);
  const [savePresetOpen, setSavePresetOpen] = useState(false);
  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[] | null>(null);

  const autoDialer = useAutoDialer((id, field, value) => updateLead(id, field as keyof Lead, value));

  // --- Direct state for lists, list members, tags, lead_tags, bookings ---
  const [lists, setLists] = useState<any[]>([]);
  const [listMembers, setListMembers] = useState<any[]>([]);
  const [tags, setTags] = useState<any[]>([]);
  const [leadTags, setLeadTags] = useState<any[]>([]);
  const [leadHasBooking, setLeadHasBooking] = useState<Record<string, boolean>>({});

  const refreshLists = useCallback(async () => {
    const { data } = await supabase.from("contact_lists").select("*").order("name");
    setLists(data || []);
  }, []);

  const refreshListMembers = useCallback(async () => {
    const { data } = await supabase.from("list_members").select("*");
    setListMembers(data || []);
  }, []);

  const refreshTags = useCallback(async () => {
    const { data } = await supabase.from("tags").select("*").order("name");
    setTags(data || []);
  }, []);

  const refreshLeadTags = useCallback(async () => {
    const { data } = await supabase.from("lead_tags").select("*");
    setLeadTags(data || []);
  }, []);

  const refreshBookings = useCallback(async () => {
    const { data } = await supabase
      .from("calendar_events")
      .select("booked_by_lead_id")
      .eq("is_booking", true)
      .not("booked_by_lead_id", "is", null);
    const map: Record<string, boolean> = {};
    (data || []).forEach((e: any) => { if (e.booked_by_lead_id) map[e.booked_by_lead_id] = true; });
    setLeadHasBooking(map);
  }, []);

  useEffect(() => {
    if (!user) return;
    refreshLists();
    refreshListMembers();
    refreshTags();
    refreshLeadTags();
    refreshBookings();
    refreshPresets();
  }, [user, refreshLists, refreshListMembers, refreshTags, refreshLeadTags, refreshBookings]);

  const refreshPresets = useCallback(async () => {
    const { data } = await supabase.from("filter_presets" as any).select("*").order("created_at", { ascending: false });
    setPresets(data || []);
  }, []);

  const savePreset = useCallback(async () => {
    if (!presetName.trim() || !user) return;
    const filters = { search, statusFilter, consentFilter, tagFilter, listFilter, sourceFilter, aiScoreRange, sentimentRange, dateRange };
    const { error } = await supabase.from("filter_presets" as any).insert({ user_id: user.id, name: presetName.trim(), filters } as any);
    if (error) { toast.error(error.message); return; }
    toast.success(`Preset "${presetName}" saved`);
    setPresetName("");
    setSavePresetOpen(false);
    refreshPresets();
  }, [presetName, user, search, statusFilter, consentFilter, tagFilter, listFilter, aiScoreRange, sentimentRange, dateRange, refreshPresets]);

  const applyPreset = useCallback((preset: any) => {
    const f = preset.filters || {};
    setSearch(f.search || "");
    setStatusFilter(f.statusFilter || "all");
    setConsentFilter(f.consentFilter || "all");
    setTagFilter(f.tagFilter || "all");
    setListFilter(f.listFilter || "all");
    setSourceFilter(f.sourceFilter || "all");
    setAiScoreRange(f.aiScoreRange || [null, null]);
    setSentimentRange(f.sentimentRange || [null, null]);
    setDateRange(f.dateRange ? [f.dateRange[0] ? new Date(f.dateRange[0]) : null, f.dateRange[1] ? new Date(f.dateRange[1]) : null] : [null, null]);
    toast.success(`Applied preset "${preset.name}"`);
  }, []);

  const deletePreset = useCallback(async (id: string) => {
    await supabase.from("filter_presets" as any).delete().eq("id", id);
    refreshPresets();
  }, [refreshPresets]);

  // Build lead → list names map
  const leadListMap = useMemo(() => {
    const map: Record<string, string[]> = {};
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
    for (const lt of leadTags) {
      const tag = tags.find(t => t.id === lt.tag_id);
      if (tag) {
        if (!map[lt.lead_id]) map[lt.lead_id] = [];
        map[lt.lead_id].push({ id: tag.id, name: tag.name, color: tag.color || "blue" });
      }
    }
    return map;
  }, [leadTags, tags]);

  const allTags = useMemo(() => tags.map(t => ({ id: t.id, name: t.name, color: t.color || "blue" })), [tags]);
  const availableLists = useMemo(() => lists.map(l => ({ id: l.id, name: l.name })), [lists]);

  const assignToList = useCallback(async (leadIds: string[], listId: string) => {
    const existing = listMembers.filter(m => m.list_id === listId).map(m => m.lead_id);
    const newMembers = leadIds.filter(id => !existing.includes(id)).map(id => ({ list_id: listId, lead_id: id }));
    if (newMembers.length === 0) { toast.info("All selected leads are already in this list."); return; }
    const { error } = await supabase.from("list_members").insert(newMembers);
    if (error) { toast.error(error.message); return; }
    toast.success(`Added ${newMembers.length} leads to list`);
    refreshListMembers();
  }, [listMembers, refreshListMembers]);

  const toggleTag = useCallback(async (leadId: string, tagId: string, assigned: boolean) => {
    if (assigned) {
      const { error } = await supabase.from("lead_tags").insert({ lead_id: leadId, tag_id: tagId });
      if (error) { toast.error("Failed to assign tag"); return; }
    } else {
      const { error } = await supabase.from("lead_tags").delete().eq("lead_id", leadId).eq("tag_id", tagId);
      if (error) { toast.error("Failed to remove tag"); return; }
    }
    refreshLeadTags();
  }, [refreshLeadTags]);

  const bulkAssignTag = useCallback(async (leadIds: string[], tagId: string) => {
    const existingSet = new Set(leadTags.filter(lt => lt.tag_id === tagId).map(lt => lt.lead_id));
    const newRows = leadIds.filter(id => !existingSet.has(id)).map(id => ({ lead_id: id, tag_id: tagId }));
    if (newRows.length === 0) { toast.info("All selected leads already have this tag."); return; }
    const { error } = await supabase.from("lead_tags").insert(newRows);
    if (error) { toast.error("Failed to assign tag"); return; }
    refreshLeadTags();
    toast.success(`Tagged ${newRows.length} leads`);
  }, [leadTags, refreshLeadTags]);

  const tagFilteredIds = useMemo(() => {
    if (tagFilter === "all") return null;
    return new Set(leadTags.filter(lt => lt.tag_id === tagFilter).map(lt => lt.lead_id));
  }, [tagFilter, leadTags]);

  const listFilteredIds = useMemo(() => {
    if (listFilter === "all") return null;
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
      const matchesAiScore =
        (aiScoreRange[0] == null || (lead.aiScore != null && lead.aiScore >= aiScoreRange[0])) &&
        (aiScoreRange[1] == null || (lead.aiScore != null && lead.aiScore <= aiScoreRange[1]));
      const matchesSentiment =
        (sentimentRange[0] == null || (lead.lastCallSentiment != null && lead.lastCallSentiment >= sentimentRange[0])) &&
        (sentimentRange[1] == null || (lead.lastCallSentiment != null && lead.lastCallSentiment <= sentimentRange[1]));
      const leadCreated = new Date((lead as any).createdAt || 0);
      const matchesDate =
        (dateRange[0] == null || leadCreated >= dateRange[0]) &&
        (dateRange[1] == null || leadCreated <= new Date(dateRange[1].getTime() + 86400000));
      const matchesSource =
        sourceFilter === "all" ||
        (sourceFilter === "booked" && leadHasBooking[lead.id]) ||
        (sourceFilter === (lead as any).source);
      return matchesSearch && matchesStatus && matchesConsent && matchesTag && matchesList && matchesAiScore && matchesSentiment && matchesDate && matchesSource;
    });
  }, [leads, search, statusFilter, consentFilter, tagFilteredIds, listFilteredIds, aiScoreRange, sentimentRange, dateRange, sourceFilter, leadHasBooking]);

  const handleViewTranscript = useCallback(async (lead: Lead) => {
    const calls = await fetchCallsForLead(lead.id);
    setTranscriptLead(lead);
    setTranscriptCalls(calls);
    setTranscriptOpen(true);
  }, [fetchCallsForLead]);

  const inListsCount = useMemo(() => new Set(listMembers.map(m => m.lead_id)).size, [listMembers]);

  // CSV Export
  const exportCsv = useCallback(() => {
    const headers = ["First Name", "Last Name", "Phone", "Status", "Reason", "Consent", "Reached", "Interested", "Time Preference", "Follow Up", "Note", "AI Score"];
    const rows = filteredLeads.map(l => [
      l.firstName, l.lastName, l.phone, l.status, l.reason,
      l.consent ? "true" : "false", l.reached, l.interested,
      l.timePreference, l.followUp, l.note, l.aiScore ?? ""
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `contacts-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredLeads.length} contacts`);
  }, [filteredLeads]);

  const executeDelete = useCallback(async (ids: string[]) => {
    setDeletingAll(true);
    try {
      await deleteLeads(ids);
      toast.success(`Deleted ${ids.length} contact${ids.length !== 1 ? "s" : ""}`);
      setSelectedLeadIds(new Set());
    } catch {
      toast.error("Failed to delete contacts");
    } finally {
      setDeletingAll(false);
    }
  }, [deleteLeads]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedLeadIds.size === 0) return;
    const ids = Array.from(selectedLeadIds);
    setShowDeleteAllConfirm(false);
    setDeleteConfirmText("");
    setPendingDeleteIds(ids);

    // Show undo toast with 5-second grace period
    const toastId = toast("Contacts will be deleted in 5 seconds", {
      description: `${ids.length} contact${ids.length !== 1 ? "s" : ""} scheduled for deletion.`,
      duration: 5500,
      action: {
        label: "Undo",
        onClick: () => {
          if (undoTimerRef.current) {
            clearTimeout(undoTimerRef.current);
            undoTimerRef.current = null;
          }
          setPendingDeleteIds(null);
          toast.info("Deletion cancelled");
        },
      },
    });

    undoTimerRef.current = setTimeout(() => {
      undoTimerRef.current = null;
      setPendingDeleteIds(null);
      executeDelete(ids);
    }, 5000);
  }, [selectedLeadIds, executeDelete]);

  const handleSelectAll = useCallback(() => {
    if (filteredLeads.length === 0) return;
    if (selectedLeadIds.size === filteredLeads.length) {
      setSelectedLeadIds(new Set());
    } else {
      setSelectedLeadIds(new Set(filteredLeads.map((l) => l.id)));
    }
  }, [filteredLeads, selectedLeadIds]);

  const headerActions = (
    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 overflow-x-auto">
      <Button
        variant={autoDialer.status.isDialing ? "destructive" : "default"}
        size="sm"
        className="gap-1 text-xs h-8 px-2.5 shrink-0 font-medium"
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
            <span className="h-2 w-2 rounded-full bg-primary-foreground animate-pulse" />
            <span className="truncate">Stop</span>
          </>
        ) : (
          <>
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Start Calling</span>
          </>
        )}
      </Button>
      {importListId ? (
        <CsvImport listId={importListId} onComplete={() => { refreshListMembers(); setImportListId(""); }} />
      ) : (
        <Button variant="outline" size="sm" className="gap-1 text-xs h-8 px-2 shrink-0 border-border/80" onClick={() => setImportPickerOpen(true)}>
          <Upload className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Import</span>
        </Button>
      )}
      <Button variant="outline" size="sm" className="gap-1 text-xs h-8 px-2 shrink-0 border-border/80" onClick={exportCsv}>
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden sm:inline">Export</span>
      </Button>
      <Button variant="outline" size="sm" className="gap-1 text-xs h-8 px-2 shrink-0 border-border/80" onClick={() => setShowAI(!showAI)}>
        <Sparkles className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden md:inline">{showAI ? "Hide AI" : "AI"}</span>
      </Button>
      {selectedLeadIds.size > 0 ? (
        <div className="flex items-center gap-1 shrink-0">
          <Button variant="outline" size="sm" className="h-8 px-2 text-xs" onClick={() => setSelectedLeadIds(new Set())}>
            <X className="h-3.5 w-3.5" />
          </Button>
          <Button variant="destructive" size="sm" className="h-8 px-2.5 text-xs gap-1" onClick={() => setShowDeleteAllConfirm(true)}>
            <Trash2 className="h-3.5 w-3.5" />
            <span>({selectedLeadIds.size})</span>
          </Button>
        </div>
      ) : filteredLeads.length > 0 ? (
        <Button variant="outline" size="sm" className="gap-1 text-xs h-8 px-2 shrink-0 border-border/80" onClick={handleSelectAll}>
          <Checkbox checked={false} className="pointer-events-none h-3.5 w-3.5" />
          <span className="hidden sm:inline">Select</span>
        </Button>
      ) : null}
    </div>
  );

  if (loading && leads.length === 0) {
    return (
      <DashboardLayout title="Contacts" subtitle="Loading contacts…" actions={headerActions}>
        <div className="flex flex-col items-center justify-center py-24 gap-3">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm">Loading contacts…</p>
        </div>
      </DashboardLayout>
    );
  }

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
      <div className="flex items-center gap-2 px-4 py-2.5 bg-card border-b border-border flex-wrap">
        <LeadsFilter
          search={search} onSearchChange={setSearch}
          statusFilter={statusFilter} onStatusFilterChange={setStatusFilter}
          consentFilter={consentFilter} onConsentFilterChange={setConsentFilter}
          tagFilter={tagFilter} onTagFilterChange={setTagFilter}
          availableTags={allTags}
          listFilter={listFilter} onListFilterChange={setListFilter}
          availableLists={availableLists}
          aiScoreRange={aiScoreRange} onAiScoreRangeChange={setAiScoreRange}
          sentimentRange={sentimentRange} onSentimentRangeChange={setSentimentRange}
          sourceFilter={sourceFilter} onSourceFilterChange={setSourceFilter}
          dateRange={dateRange} onDateRangeChange={setDateRange}
        />

        {(search || statusFilter !== "all" || consentFilter !== "all" || tagFilter !== "all" || listFilter !== "all" || sourceFilter !== "all" || aiScoreRange[0] != null || aiScoreRange[1] != null || sentimentRange[0] != null || sentimentRange[1] != null || dateRange[0] != null || dateRange[1] != null) && (
          <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground" onClick={() => {
            setSearch(""); setStatusFilter("all"); setConsentFilter("all"); setTagFilter("all"); setListFilter("all"); setSourceFilter("all"); setAiScoreRange([null, null]); setSentimentRange([null, null]); setDateRange([null, null]);
          }}>
            Clear filters
          </Button>
        )}

        {/* Presets */}
        <div className="flex items-center gap-1.5">
          {presets.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  Presets ({presets.length})
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-2" align="start">
                <div className="space-y-1">
                  {presets.map(p => (
                    <div key={p.id} className="flex items-center gap-1 group">
                      <button
                        className="flex-1 text-left text-xs px-2 py-1.5 rounded hover:bg-accent/50 truncate"
                        onClick={() => applyPreset(p)}
                      >
                        {p.name}
                      </button>
                      <button
                        className="text-muted-foreground/50 hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity text-xs px-1"
                        onClick={() => deletePreset(p.id)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          )}
          <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs text-muted-foreground" onClick={() => setSavePresetOpen(true)}>
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>
        </div>

        <span className="text-xs text-muted-foreground ml-auto">
          {filteredLeads.length} result{filteredLeads.length !== 1 ? "s" : ""}
        </span>
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        <div className="flex-1 flex flex-col overflow-hidden">
          <LeadsTable
            leads={filteredLeads}
            isLoading={loading}
            selectedIds={selectedLeadIds}
            onSelectedIdsChange={setSelectedLeadIds}
            leadListMap={leadListMap}
            availableLists={availableLists}
            onAssignToList={assignToList}
            leadTagMap={leadTagMap}
            allTags={allTags}
            onToggleTag={toggleTag}
            onBulkAssignTag={bulkAssignTag}
            leadHasBooking={leadHasBooking}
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
        </div>

        {showAI && (
          <div className="w-[380px] h-full shrink-0 border-l border-border absolute right-0 top-0 bottom-0 bg-card z-10 shadow-lg">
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
              {lists.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {lists.length === 0 && <p className="text-xs text-muted-foreground">No lists yet. Create one on the Lists page first.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setImportPickerOpen(false); setImportListId(""); }}>Cancel</Button>
            <Button disabled={!importListId} onClick={() => setImportPickerOpen(false)}>Continue</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save preset dialog */}
      <Dialog open={savePresetOpen} onOpenChange={setSavePresetOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Save filter preset</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Save the current filters as a reusable preset.</p>
          <Input
            placeholder="Preset name"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") savePreset(); }}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setSavePresetOpen(false); setPresetName(""); }}>Cancel</Button>
            <Button onClick={savePreset} disabled={!presetName.trim()}>Save Preset</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteAllConfirm} onOpenChange={(open) => { setShowDeleteAllConfirm(open); if (!open) setDeleteConfirmText(""); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedLeadIds.size} contact{selectedLeadIds.size !== 1 ? "s" : ""}?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <span className="block">
                This will permanently delete <strong>{selectedLeadIds.size}</strong> contact{selectedLeadIds.size !== 1 ? "s" : ""} and all associated data (calls, SMS, tags). This action cannot be undone.
              </span>
              <span className="block text-sm">
                Type <strong className="text-destructive font-mono">DELETE</strong> to confirm:
              </span>
              <Input
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="font-mono"
                autoFocus
              />
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingAll} onClick={() => setDeleteConfirmText("")}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSelected}
              disabled={deletingAll || deleteConfirmText !== "DELETE"}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingAll ? "Deleting…" : `Delete ${selectedLeadIds.size} contact${selectedLeadIds.size !== 1 ? "s" : ""}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
};

export default Index;
