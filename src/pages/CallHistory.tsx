import AudioWaveformPlayer from "@/components/AudioWaveformPlayer";
import ManageFieldsDialog from "@/components/ManageFieldsDialog";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Play, FileText, Download, Clock, ChevronLeft, ChevronRight,
  Search, CalendarIcon, ArrowUpDown, ArrowUp, ArrowDown,
  PhoneIncoming, PhoneOutgoing, FileDown, Trash2, Tag, X,
  RefreshCw, Timer,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, isToday, isWithinInterval, startOfDay, endOfDay, subDays, startOfMonth } from "date-fns";
import { useState, useMemo, useEffect, useCallback } from "react";
import { useSubAccount } from "@/hooks/useSubAccount";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";
import { toast } from "sonner";

const outcomeColor: Record<string, string> = {
  sales_inquiry: "bg-green-500/10 text-green-600",
  support: "bg-blue-500/10 text-blue-600",
  billing: "bg-yellow-500/10 text-yellow-600",
  wrong_number: "bg-red-500/10 text-red-600",
  unknown: "bg-muted text-muted-foreground",
};

const PAGE_SIZE = 100;

type SortKey = "date" | "duration" | "sentiment" | "quality" | "aiScore";
type SortDir = "asc" | "desc";

const sortableColumns: Record<string, SortKey> = {
  date: "date",
  duration: "duration",
  sentiment: "sentiment",
  quality: "quality",
  aiScore: "aiScore",
};

const CALL_HISTORY_COLUMNS = [
  { key: "agentName", label: "Agent", width: "w-28" },
  { key: "sessionId", label: "Call ID", width: "w-36" },
  { key: "batchCallId", label: "Batch Call ID", width: "w-36", defaultVisible: false },
  { key: "channelType", label: "Type", width: "w-24" },
  { key: "duration", label: "Duration", width: "w-20" },
  { key: "fromNumber", label: "From", width: "w-28" },
  { key: "toNumber", label: "To", width: "w-28" },
  { key: "userSentiment", label: "User Sentiment", width: "w-28" },
  { key: "endReason", label: "Disconnection Reason", width: "w-28" },
  { key: "callStatus", label: "Call Status", width: "w-28" },
  { key: "callSuccessful", label: "Call Successful", width: "w-24" },
  { key: "e2eLatency", label: "E2E Latency", width: "w-24" },
  { key: "cost", label: "Cost", width: "w-20" },
  { key: "firstName", label: "First Name", width: "w-28" },
  { key: "lastName", label: "Last Name", width: "w-28" },
  { key: "phone", label: "Phone", width: "w-32" },
  { key: "email", label: "Email", width: "w-36", defaultVisible: false },
  { key: "direction", label: "Direction", width: "w-24" },
  { key: "status", label: "Status", width: "w-36" },
  { key: "tags", label: "Tags", width: "w-36" },
  { key: "date", label: "Date", width: "w-32" },
  { key: "sessionOutcome", label: "Session Outcome", width: "w-28", defaultVisible: false },
  { key: "agentId", label: "Agent ID", width: "w-36", defaultVisible: false },
  { key: "agentVersion", label: "Agent Version", width: "w-24", defaultVisible: false },
  { key: "intent", label: "Intent", width: "w-28", defaultVisible: false },
  { key: "sentiment", label: "Sentiment", width: "w-24", defaultVisible: false },
  { key: "quality", label: "Quality", width: "w-20", defaultVisible: false },
  { key: "aiScore", label: "AI Score", width: "w-20", defaultVisible: false },
  { key: "summary", label: "AI Summary", width: "w-48", defaultVisible: false },
  { key: "publicLogUrl", label: "Public Log URL", width: "w-32", defaultVisible: false },
  { key: "companyName", label: "Company", width: "w-32", defaultVisible: false },
  { key: "title", label: "Title", width: "w-28", defaultVisible: false },
  { key: "website", label: "Website", width: "w-32", defaultVisible: false },
  { key: "companyType", label: "Company Type", width: "w-28", defaultVisible: false },
  { key: "companyState", label: "Company State", width: "w-24", defaultVisible: false },
  { key: "linkedinUrl", label: "LinkedIn", width: "w-32", defaultVisible: false },
  { key: "directPhone2", label: "Phone 2", width: "w-28", defaultVisible: false },
  { key: "address", label: "Address", width: "w-36", defaultVisible: false },
  { key: "city", label: "City", width: "w-24", defaultVisible: false },
  { key: "state", label: "State", width: "w-20", defaultVisible: false },
  { key: "zip", label: "Zip", width: "w-20", defaultVisible: false },
  { key: "source", label: "Source", width: "w-24", defaultVisible: false },
  { key: "note", label: "Note", width: "w-48", defaultVisible: false },
  { key: "reason", label: "Reason", width: "w-28", defaultVisible: false },
  { key: "reached", label: "Reached?", width: "w-24", defaultVisible: false },
  { key: "interested", label: "Interested?", width: "w-24", defaultVisible: false },
  { key: "followUp", label: "Follow Up", width: "w-28", defaultVisible: false },
  { key: "timePref", label: "Time Pref", width: "w-24", defaultVisible: false },
  { key: "consent", label: "Consent", width: "w-20", defaultVisible: false },
  { key: "disposition", label: "Disposition", width: "w-28", defaultVisible: false },
  { key: "recording", label: "Recording", width: "w-20" },
  { key: "scrubbedRecording", label: "Scrubbed Rec.", width: "w-20", defaultVisible: false },
];

const columns = CALL_HISTORY_COLUMNS;

const allColumnKeys = new Set(columns.filter(c => (c as any).defaultVisible !== false).map(c => c.key));

function getSortValue(c: any, key: SortKey): number {
  switch (key) {
    case "date": return new Date(c.created_at).getTime();
    case "duration": return c.duration_seconds || 0;
    case "sentiment": return c.sentiment_score ?? -1;
    case "quality": return c.call_quality_score ?? -1;
    case "aiScore": return c.leads?.ai_score ?? -1;
  }
}

function exportToCsv(rows: any[], leadTagMap: Record<string, { name: string }[]>) {
  const headers = [
    "First Name", "Last Name", "Phone", "Email", "Company", "Title",
    "Direction", "Status", "Tags", "Date", "Duration (s)",
    "Agent", "Agent ID", "Agent Version", "Call ID", "Batch Call ID",
    "Type", "From", "To", "Call Status", "Call Successful",
    "Disconnection Reason", "User Sentiment", "Sentiment Score",
    "E2E Latency (ms)", "Cost", "Intent", "Quality", "AI Score",
    "Session Outcome", "Disposition", "Summary", "Note",
    "Reached", "Interested", "Recording URL", "Scrubbed Recording URL",
    "Public Log URL",
  ];
  const csvRows = rows.map(c => {
    const lead = c.leads;
    const tags = (leadTagMap[lead?.id] || []).map(t => t.name).join("; ");
    return [
      lead?.first_name || "", lead?.last_name || "", lead?.phone || "",
      lead?.email || "", lead?.company_name || "", lead?.title || "",
      c.direction || "outbound", lead?.status || "", tags,
      format(new Date(c.created_at), "yyyy-MM-dd HH:mm:ss"),
      String(c.duration_seconds || 0),
      c.agent_name || "", c.agent_id || "", c.agent_version != null ? String(c.agent_version) : "",
      c.retell_call_id || "", c.batch_call_id || "",
      c.channel_type || "", c.from_number || "", c.to_number || "",
      c.call_status || "", c.call_successful != null ? String(c.call_successful) : "",
      c.end_reason || "", c.user_sentiment || "",
      c.sentiment_score != null ? String(c.sentiment_score) : "",
      c.e2e_latency_ms != null ? String(c.e2e_latency_ms) : "",
      c.cost != null ? String(c.cost) : "",
      c.detected_intent || "",
      c.call_quality_score != null ? String(c.call_quality_score) : "",
      lead?.ai_score != null ? String(lead.ai_score) : "",
      c.session_outcome || "", c.disposition || "",
      lead?.ai_summary || "", lead?.note || "",
      lead?.reached || "", lead?.interested || "",
      c.recording_url || "", c.scrubbed_recording_url || "",
      c.public_log_url || "",
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(",");
  });
  const blob = new Blob([headers.join(",") + "\n" + csvRows.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `call-history-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const CallHistory = () => {
  const { activeSubAccountId } = useSubAccount();
  const [selected, setSelected] = useState<any>(null);
  const [page, setPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [intentFilter, setIntentFilter] = useState("all");
  const [directionFilter, setDirectionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [sentimentRange, setSentimentRange] = useState<[number, number]>([0, 100]);
  const [qualityRange, setQualityRange] = useState<[number, number]>([0, 100]);
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // Duration range filter (stored in minutes for UI, converted to seconds for filtering)
  const [durationMin, setDurationMin] = useState("");
  const [durationMax, setDurationMax] = useState("");
  const durationActive = durationMin !== "" || durationMax !== "";

  // Column visibility
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(allColumnKeys));

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showTagAssign, setShowTagAssign] = useState(false);
  const [showStatusUpdate, setShowStatusUpdate] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkTagging, setBulkTagging] = useState(false);
  const [bulkUpdatingStatus, setBulkUpdatingStatus] = useState(false);
  const [bulkTagId, setBulkTagId] = useState("");
  const [bulkStatus, setBulkStatus] = useState("");
  const [syncing, setSyncing] = useState(false);

  const queryClient = useQueryClient();

  const { data: calls, isLoading } = useQuery({
    queryKey: ["call-history", activeSubAccountId],
    queryFn: async () => {
      const PAGE = 1000;
      let all: any[] = [];
      let from = 0;
      let done = false;
      while (!done) {
        let q = supabase
          .from("calls")
          .select("*, leads(id, first_name, last_name, phone, status, ai_summary, ai_score, note, reached, interested)")
          .order("created_at", { ascending: false })
          .range(from, from + PAGE - 1);
        if (activeSubAccountId) q = q.eq("sub_account_id", activeSubAccountId);
        const { data, error } = await q;
        if (error) throw error;
        if (!data || data.length === 0) done = true;
        else { all = all.concat(data); if (data.length < PAGE) done = true; else from += PAGE; }
      }
      return all;
    },
  });

  // Realtime subscription — clear selection on live updates
  useEffect(() => {
    const channel = supabase
      .channel("calls-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "calls" }, () => {
        queryClient.invalidateQueries({ queryKey: ["call-history"] });
        setSelectedIds(new Set());
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  const { data: tags } = useQuery({
    queryKey: ["tags"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tags").select("*");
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

  const leadTagMap = useMemo(() => {
    const map: Record<string, { name: string; color: string }[]> = {};
    if (!leadTags || !tags) return map;
    for (const lt of leadTags) {
      const tag = tags.find(t => t.id === lt.tag_id);
      if (tag) {
        if (!map[lt.lead_id]) map[lt.lead_id] = [];
        map[lt.lead_id].push({ name: tag.name, color: tag.color || "blue" });
      }
    }
    return map;
  }, [leadTags, tags]);

  // Check if advanced score filters are active (not at default range)
  const sentimentActive = sentimentRange[0] > 0 || sentimentRange[1] < 100;
  const qualityActive = qualityRange[0] > 0 || qualityRange[1] < 100;

  // Filtered + sorted data
  const filteredCalls = useMemo(() => {
    let result = calls || [];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(c => {
        const lead = c.leads;
        const name = `${lead?.first_name || ""} ${lead?.last_name || ""}`.toLowerCase();
        const phone = (lead?.phone || "").toLowerCase();
        return name.includes(q) || phone.includes(q);
      });
    }

    if (intentFilter !== "all") {
      result = result.filter(c => c.detected_intent === intentFilter);
    }

    if (directionFilter !== "all") {
      result = result.filter(c => (c.direction || "outbound") === directionFilter);
    }

    if (statusFilter !== "all") {
      result = result.filter(c => c.leads?.status === statusFilter);
    }

    if (sentimentActive) {
      result = result.filter(c => {
        if (c.sentiment_score == null) return false;
        return c.sentiment_score >= sentimentRange[0] && c.sentiment_score <= sentimentRange[1];
      });
    }

    if (qualityActive) {
      result = result.filter(c => {
        if (c.call_quality_score == null) return false;
        return c.call_quality_score >= qualityRange[0] && c.call_quality_score <= qualityRange[1];
      });
    }

    // Duration range filter (UI is in minutes, data is in seconds)
    if (durationActive) {
      const minSec = durationMin !== "" ? parseFloat(durationMin) * 60 : 0;
      const maxSec = durationMax !== "" ? parseFloat(durationMax) * 60 : Infinity;
      result = result.filter(c => {
        const dur = c.duration_seconds || 0;
        return dur >= minSec && dur <= maxSec;
      });
    }

    if (dateRange?.from) {
      result = result.filter(c => {
        const d = new Date(c.created_at);
        const from = startOfDay(dateRange.from!);
        const to = dateRange.to ? endOfDay(dateRange.to) : endOfDay(dateRange.from!);
        return isWithinInterval(d, { start: from, end: to });
      });
    }

    result = [...result].sort((a, b) => {
      const va = getSortValue(a, sortKey);
      const vb = getSortValue(b, sortKey);
      return sortDir === "asc" ? va - vb : vb - va;
    });

    return result;
  }, [calls, searchQuery, intentFilter, directionFilter, statusFilter, sentimentRange, qualityRange, durationMin, durationMax, durationActive, dateRange, sortKey, sortDir, sentimentActive, qualityActive]);

  const totalPages = Math.max(1, Math.ceil(filteredCalls.length / PAGE_SIZE));
  const pagedCalls = useMemo(() => filteredCalls.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), [filteredCalls, page]);

  useEffect(() => { setPage(0); }, [searchQuery, intentFilter, directionFilter, statusFilter, sentimentRange, qualityRange, durationMin, durationMax, dateRange, sortKey, sortDir]);

  const allCalls = calls || [];
  const todayCalls = allCalls.filter((c) => isToday(new Date(c.created_at))).length;
  const avgDur = allCalls.length ? Math.round(allCalls.reduce((s, c) => s + (c.duration_seconds || 0), 0) / allCalls.length) : 0;
  const recordingsCount = allCalls.filter(c => c.recording_url && c.recording_url.trim() !== "").length;
  const totalRecDur = allCalls.filter(c => c.recording_url && c.recording_url.trim() !== "").reduce((s, c) => s + (c.duration_seconds || 0), 0);

  const handleSort = useCallback((key: string) => {
    const sk = sortableColumns[key];
    if (!sk) return;
    if (sortKey === sk) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(sk);
      setSortDir("desc");
    }
  }, [sortKey]);

  const SortIcon = ({ colKey }: { colKey: string }) => {
    const sk = sortableColumns[colKey];
    if (!sk) return null;
    if (sortKey !== sk) return <ArrowUpDown className="h-3 w-3 ml-1 opacity-30" />;
    return sortDir === "asc" ? <ArrowUp className="h-3 w-3 ml-1 text-primary" /> : <ArrowDown className="h-3 w-3 ml-1 text-primary" />;
  };

  // Visible columns
  const displayColumns = useMemo(() => columns.filter(c => visibleColumns.has(c.key)), [visibleColumns]);

  const toggleColumn = (key: string) => {
    setVisibleColumns(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        if (next.size <= 1) return next; // keep at least 1
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // ---- Bulk selection helpers ----
  const allPageIds = pagedCalls.map(c => c.id);
  const allPageSelected = allPageIds.length > 0 && allPageIds.every(id => selectedIds.has(id));
  const someSelected = selectedIds.size > 0;

  const toggleSelectAll = () => {
    if (allPageSelected) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        allPageIds.forEach(id => next.delete(id));
        return next;
      });
    } else {
      setSelectedIds(prev => {
        const next = new Set(prev);
        allPageIds.forEach(id => next.add(id));
        return next;
      });
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  // Bulk delete
  const handleBulkDelete = async () => {
    setBulkDeleting(true);
    const ids = Array.from(selectedIds);
    const { error } = await supabase.from("calls").delete().in("id", ids);
    setBulkDeleting(false);
    setShowDeleteConfirm(false);
    if (error) {
      toast.error("Failed to delete selected calls");
    } else {
      toast.success(`Deleted ${ids.length} call(s)`);
      clearSelection();
      queryClient.invalidateQueries({ queryKey: ["call-history"] });
    }
  };

  // Bulk export selected
  const handleBulkExport = () => {
    const rows = filteredCalls.filter(c => selectedIds.has(c.id));
    exportToCsv(rows, leadTagMap);
    toast.success(`Exported ${rows.length} call(s)`);
  };

  // Bulk tag assignment
  const handleBulkTagAssign = async () => {
    if (!bulkTagId) return;
    setBulkTagging(true);
    const leadIds = new Set<string>();
    for (const c of filteredCalls) {
      if (selectedIds.has(c.id) && c.leads?.id) {
        leadIds.add(c.leads.id);
      }
    }
    const inserts = Array.from(leadIds).map(lead_id => ({ lead_id, tag_id: bulkTagId }));
    const { error } = await supabase.from("lead_tags").upsert(inserts, { onConflict: "lead_id,tag_id", ignoreDuplicates: true });
    setBulkTagging(false);
    setShowTagAssign(false);
    setBulkTagId("");
    if (error) {
      toast.error("Failed to assign tag");
    } else {
      toast.success(`Tag assigned to ${leadIds.size} lead(s)`);
      queryClient.invalidateQueries({ queryKey: ["lead-tags"] });
    }
  };

  // Bulk status update
  const handleBulkStatusUpdate = async () => {
    if (!bulkStatus) return;
    setBulkUpdatingStatus(true);
    const leadIds: string[] = [];
    for (const c of filteredCalls) {
      if (selectedIds.has(c.id) && c.leads?.id) {
        leadIds.push(c.leads.id);
      }
    }
    const uniqueLeadIds = [...new Set(leadIds)];
    const { error } = await supabase.from("leads").update({ status: bulkStatus }).in("id", uniqueLeadIds);
    setBulkUpdatingStatus(false);
    setShowStatusUpdate(false);
    setBulkStatus("");
    if (error) {
      toast.error("Failed to update status");
    } else {
      toast.success(`Updated status for ${uniqueLeadIds.length} lead(s)`);
      clearSelection();
      queryClient.invalidateQueries({ queryKey: ["call-history"] });
    }
  };

  // Sync Retell history
  const handleSyncRetellHistory = async () => {
    setSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke('retell-sync-history');
      if (error) throw error;
      const result = data as { synced: number; skipped: number; createdLeads: number; noLead: number };
      toast.success(`Synced ${result.synced} calls, created ${result.createdLeads} new contacts (${result.skipped} already existed, ${result.noLead} had no phone number)`);
      queryClient.invalidateQueries({ queryKey: ["call-history"] });
    } catch (err: any) {
      toast.error(err.message || "Failed to sync Retell history");
    } finally {
      setSyncing(false);
    }
  };

  // Date presets
  const applyDatePreset = (preset: string) => {
    const today = new Date();
    switch (preset) {
      case "7d":
        setDateRange({ from: subDays(today, 7), to: today });
        break;
      case "30d":
        setDateRange({ from: subDays(today, 30), to: today });
        break;
      case "month":
        setDateRange({ from: startOfMonth(today), to: today });
        break;
    }
  };

  const hasAnyFilter = searchQuery || intentFilter !== "all" || directionFilter !== "all" || statusFilter !== "all" || sentimentActive || qualityActive || durationActive || dateRange?.from;

  const renderCell = (c: any, col: typeof columns[number]) => {
    const lead = c.leads;
    const cellBase = "px-3 py-1.5 border-r border-border text-xs";

    switch (col.key) {
      case "firstName":
        return <td key={col.key} className={`${cellBase} font-medium cursor-pointer`} onClick={(e) => { e.stopPropagation(); setSelected(c); }}>{lead?.first_name || "—"}</td>;
      case "lastName":
        return <td key={col.key} className={`${cellBase}`}>{lead?.last_name || "—"}</td>;
      case "phone":
        return <td key={col.key} className={`${cellBase} font-mono text-muted-foreground`}>{lead?.phone || "—"}</td>;
      case "direction": {
        const dir = c.direction || "outbound";
        return (
          <td key={col.key} className={cellBase}>
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${dir === "inbound" ? "bg-blue-500/10 text-blue-600" : "bg-emerald-500/10 text-emerald-600"}`}>
              {dir === "inbound" ? <PhoneIncoming className="h-3 w-3" /> : <PhoneOutgoing className="h-3 w-3" />}
              {dir}
            </span>
          </td>
        );
      }
      case "status": {
        const statusColors: Record<string, string> = {
          "Waiting": "bg-[hsl(var(--status-waiting))]/10 text-[hsl(var(--status-waiting))] border-[hsl(var(--status-waiting))]/20",
          "Called": "bg-[hsl(var(--status-success))]/10 text-[hsl(var(--status-success))] border-[hsl(var(--status-success))]/20",
          "Failed": "bg-[hsl(var(--status-failed))]/10 text-[hsl(var(--status-failed))] border-[hsl(var(--status-failed))]/20",
        };
        return (
          <td key={col.key} className={cellBase}>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusColors[lead?.status] || "bg-secondary text-secondary-foreground"}`}>
              {lead?.status || "—"}
            </span>
          </td>
        );
      }
      case "tags": {
        const cTags = leadTagMap[lead?.id] || [];
        return (
          <td key={col.key} className={cellBase}>
            {cTags.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {cTags.map((t, i) => <span key={i} className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">{t.name}</span>)}
              </div>
            ) : <span className="text-muted-foreground/30">—</span>}
          </td>
        );
      }
      case "date":
        return <td key={col.key} className={`${cellBase} text-muted-foreground`}>{format(new Date(c.created_at), "MMM d, h:mm a")}</td>;
      case "duration":
        return <td key={col.key} className={cellBase}>{Math.floor((c.duration_seconds || 0) / 60)}:{String((c.duration_seconds || 0) % 60).padStart(2, "0")}</td>;
      case "channelType":
        return <td key={col.key} className={cellBase}>{c.channel_type || <span className="text-muted-foreground/30">—</span>}</td>;
      case "cost":
        return <td key={col.key} className={cellBase}>{c.cost != null ? `$${Number(c.cost).toFixed(4)}` : <span className="text-muted-foreground/30">—</span>}</td>;
      case "sessionId":
        return <td key={col.key} className={`${cellBase} font-mono text-[10px] max-w-[140px] truncate`} title={c.retell_call_id || ""}>{c.retell_call_id || <span className="text-muted-foreground/30">—</span>}</td>;
      case "endReason":
        return <td key={col.key} className={cellBase}>{c.end_reason ? <span className="capitalize">{c.end_reason.replace(/_/g, " ")}</span> : <span className="text-muted-foreground/30">—</span>}</td>;
      case "callStatus":
        return <td key={col.key} className={cellBase}><span className="capitalize">{c.call_status || "—"}</span></td>;
      case "userSentiment": {
        const sentColors: Record<string, string> = {
          Positive: "text-green-600", "Very Positive": "text-green-600", "Somewhat Positive": "text-green-600",
          Neutral: "text-yellow-600", Unknown: "text-muted-foreground",
          Negative: "text-red-500", "Somewhat Negative": "text-red-500",
        };
        return <td key={col.key} className={cellBase}>{c.user_sentiment ? <span className={`font-medium ${sentColors[c.user_sentiment] || ""}`}>{c.user_sentiment}</span> : <span className="text-muted-foreground/30">—</span>}</td>;
      }
      case "fromNumber":
        return <td key={col.key} className={`${cellBase} font-mono text-muted-foreground`}>{c.from_number || <span className="text-muted-foreground/30">—</span>}</td>;
      case "toNumber":
        return <td key={col.key} className={`${cellBase} font-mono text-muted-foreground`}>{c.to_number || <span className="text-muted-foreground/30">—</span>}</td>;
      case "sessionOutcome":
        return <td key={col.key} className={cellBase}>{c.session_outcome ? <span className="capitalize">{c.session_outcome}</span> : <span className="text-muted-foreground/30">—</span>}</td>;
      case "e2eLatency":
        return <td key={col.key} className={cellBase}>{c.e2e_latency_ms != null ? `${Math.round(Number(c.e2e_latency_ms))}ms` : <span className="text-muted-foreground/30">—</span>}</td>;
      case "batchCallId":
        return <td key={col.key} className={`${cellBase} font-mono text-[10px] max-w-[140px] truncate`} title={c.batch_call_id || ""}>{c.batch_call_id || <span className="text-muted-foreground/30">—</span>}</td>;
      case "callSuccessful":
        return <td key={col.key} className={cellBase}>{c.call_successful != null ? (c.call_successful ? <span className="text-green-600 font-medium">Yes</span> : <span className="text-red-500 font-medium">No</span>) : <span className="text-muted-foreground/30">—</span>}</td>;
      case "agentId":
        return <td key={col.key} className={`${cellBase} font-mono text-[10px] max-w-[140px] truncate`} title={c.agent_id || ""}>{c.agent_id || <span className="text-muted-foreground/30">—</span>}</td>;
      case "agentVersion":
        return <td key={col.key} className={cellBase}>{c.agent_version != null ? `v${c.agent_version}` : <span className="text-muted-foreground/30">—</span>}</td>;
      case "agentName":
        return <td key={col.key} className={cellBase}>{c.agent_name || <span className="text-muted-foreground/30">—</span>}</td>;
      case "publicLogUrl":
        return <td key={col.key} className={cellBase}>{c.public_log_url ? <a href={c.public_log_url} target="_blank" rel="noopener noreferrer" className="text-primary underline text-[10px]">View Log</a> : <span className="text-muted-foreground/30">—</span>}</td>;
      case "scrubbedRecording":
        return (
          <td key={col.key} className={`${cellBase} text-center`}>
            {c.scrubbed_recording_url && c.scrubbed_recording_url.trim() !== "" ? (
              <a href={c.scrubbed_recording_url} target="_blank" rel="noopener noreferrer"><Play className="h-3.5 w-3.5 text-muted-foreground inline" /></a>
            ) : <span className="text-muted-foreground/30">—</span>}
          </td>
        );
      case "intent": {
        const intent = c.detected_intent;
        return (
          <td key={col.key} className={cellBase}>
            {intent ? (
              <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${outcomeColor[intent] || outcomeColor.unknown}`}>
                {intent.replace(/_/g, " ")}
              </span>
            ) : <span className="text-muted-foreground/30">—</span>}
          </td>
        );
      }
      case "sentiment":
        return (
          <td key={col.key} className={cellBase}>
            {c.sentiment_score != null ? (
              <span className={`font-medium ${c.sentiment_score >= 70 ? "text-green-600" : c.sentiment_score >= 50 ? "text-yellow-600" : "text-red-500"}`}>{c.sentiment_score}%</span>
            ) : <span className="text-muted-foreground/30">—</span>}
          </td>
        );
      case "quality":
        return (
          <td key={col.key} className={cellBase}>
            {c.call_quality_score != null ? (
              <span className={`font-bold ${c.call_quality_score >= 70 ? "text-green-600" : c.call_quality_score >= 40 ? "text-yellow-600" : "text-red-500"}`}>{c.call_quality_score}</span>
            ) : <span className="text-muted-foreground/30">—</span>}
          </td>
        );
      case "aiScore":
        return (
          <td key={col.key} className={cellBase}>
            {lead?.ai_score != null ? (
              <span className={`font-bold ${lead.ai_score >= 70 ? "text-green-600" : lead.ai_score >= 40 ? "text-yellow-600" : "text-red-500"}`}>{lead.ai_score}</span>
            ) : <span className="text-muted-foreground/30">—</span>}
          </td>
        );
      case "summary":
        return (
          <td key={col.key} className={`${cellBase} max-w-[200px]`} title={lead?.ai_summary || ""}>
            {lead?.ai_summary ? (
              <span className="text-muted-foreground line-clamp-2 text-[11px]">{lead.ai_summary}</span>
            ) : <span className="text-muted-foreground/30">—</span>}
          </td>
        );
      case "note":
        return (
          <td key={col.key} className={`${cellBase} max-w-[200px] text-muted-foreground`} title={lead?.note || ""}>
            {lead?.note ? <span className="line-clamp-2 text-[11px]">{lead.note}</span> : <span className="text-muted-foreground/30">—</span>}
          </td>
        );
      case "reached":
        return <td key={col.key} className={`${cellBase} text-muted-foreground`}>{lead?.reached || <span className="text-muted-foreground/30">—</span>}</td>;
      case "interested":
        return <td key={col.key} className={`${cellBase} text-muted-foreground`}>{lead?.interested || <span className="text-muted-foreground/30">—</span>}</td>;
      case "email":
        return <td key={col.key} className={`${cellBase} text-muted-foreground`}>{lead?.email || <span className="text-muted-foreground/30">—</span>}</td>;
      case "companyName":
        return <td key={col.key} className={cellBase}>{lead?.company_name || <span className="text-muted-foreground/30">—</span>}</td>;
      case "title":
        return <td key={col.key} className={cellBase}>{lead?.title || <span className="text-muted-foreground/30">—</span>}</td>;
      case "website":
        return <td key={col.key} className={`${cellBase} text-muted-foreground`}>{lead?.website || <span className="text-muted-foreground/30">—</span>}</td>;
      case "companyType":
        return <td key={col.key} className={cellBase}>{lead?.company_type || <span className="text-muted-foreground/30">—</span>}</td>;
      case "companyState":
        return <td key={col.key} className={cellBase}>{lead?.company_state || <span className="text-muted-foreground/30">—</span>}</td>;
      case "linkedinUrl":
        return <td key={col.key} className={`${cellBase} max-w-[120px] truncate`}>{lead?.linkedin_url || <span className="text-muted-foreground/30">—</span>}</td>;
      case "directPhone2":
        return <td key={col.key} className={`${cellBase} font-mono text-muted-foreground`}>{lead?.direct_phone_2 || <span className="text-muted-foreground/30">—</span>}</td>;
      case "address":
        return <td key={col.key} className={cellBase}>{lead?.address || <span className="text-muted-foreground/30">—</span>}</td>;
      case "city":
        return <td key={col.key} className={cellBase}>{lead?.city || <span className="text-muted-foreground/30">—</span>}</td>;
      case "state":
        return <td key={col.key} className={cellBase}>{lead?.state || <span className="text-muted-foreground/30">—</span>}</td>;
      case "zip":
        return <td key={col.key} className={cellBase}>{lead?.zip || <span className="text-muted-foreground/30">—</span>}</td>;
      case "source":
        return <td key={col.key} className={cellBase}>{lead?.source || <span className="text-muted-foreground/30">—</span>}</td>;
      case "reason":
        return <td key={col.key} className={cellBase}>{lead?.reason || <span className="text-muted-foreground/30">—</span>}</td>;
      case "followUp":
        return <td key={col.key} className={cellBase}>{lead?.follow_up || <span className="text-muted-foreground/30">—</span>}</td>;
      case "timePref":
        return <td key={col.key} className={cellBase}>{lead?.time_preference || <span className="text-muted-foreground/30">—</span>}</td>;
      case "consent":
        return <td key={col.key} className={cellBase}>{lead?.consent ? "✅" : "❌"}</td>;
      case "disposition": {
        const dispColors: Record<string, string> = {
          interested: "bg-green-500/10 text-green-600",
          not_interested: "bg-red-500/10 text-red-600",
          callback: "bg-blue-500/10 text-blue-600",
          voicemail: "bg-yellow-500/10 text-yellow-600",
          wrong_number: "bg-orange-500/10 text-orange-600",
          no_answer: "bg-muted text-muted-foreground",
          busy: "bg-muted text-muted-foreground",
          dnc: "bg-destructive/10 text-destructive",
        };
        return (
          <td key={col.key} className={cellBase}>
            {c.disposition ? (
              <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium capitalize ${dispColors[c.disposition] || "bg-muted text-muted-foreground"}`}>
                {c.disposition.replace(/_/g, " ")}
              </span>
            ) : <span className="text-muted-foreground/30">—</span>}
          </td>
        );
      }
      case "recording":
        return (
          <td key={col.key} className={`${cellBase} text-center`}>
            {c.recording_url && c.recording_url.trim() !== "" ? (
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); setSelected(c); }}>
                <Play className="h-3.5 w-3.5 text-primary" />
              </Button>
            ) : c.transcript ? (
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); setSelected(c); }}>
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            ) : <span className="text-muted-foreground/30">—</span>}
          </td>
        );
      default:
        return <td key={col.key} className={cellBase}>—</td>;
    }
  };

  return (
    <DashboardLayout title="Call History" subtitle={`${allCalls.length} total calls`}>
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Stats bar */}
        <div className="flex items-center gap-4 px-4 py-3 bg-card border-b border-border overflow-x-auto">
          {[
            { l: "Total Calls", v: String(allCalls.length), color: "text-foreground", bg: "bg-secondary" },
            { l: "Today", v: String(todayCalls), color: "text-primary", bg: "bg-primary/10" },
            { l: "Avg Duration", v: `${Math.floor(avgDur / 60)}:${String(avgDur % 60).padStart(2, "0")}`, color: "text-foreground", bg: "bg-secondary" },
            { l: "With Transcript", v: String(allCalls.filter(c => c.transcript && c.transcript.trim()).length), color: "text-primary", bg: "bg-primary/10" },
            { l: "Recordings", v: String(recordingsCount), color: "text-primary", bg: "bg-primary/10" },
            { l: "Recording Time", v: `${Math.floor(totalRecDur / 3600)}h ${Math.floor((totalRecDur % 3600) / 60)}m`, color: "text-foreground", bg: "bg-secondary" },
          ].map(s => (
            <div key={s.l} className="flex items-center gap-2.5 min-w-fit">
              <div className={`h-8 w-8 rounded-lg ${s.bg} flex items-center justify-center`}>
                <Clock className={`h-4 w-4 ${s.color}`} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground leading-none mb-0.5">{s.l}</p>
                <p className="text-sm font-semibold leading-none">{s.v}</p>
              </div>
            </div>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={handleSyncRetellHistory} disabled={syncing}>
              <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
              {syncing ? "Syncing..." : "Sync Retell History"}
            </Button>
            <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => exportToCsv(filteredCalls, leadTagMap)}>
              <FileDown className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-3 px-4 py-2.5 bg-card border-b border-border flex-wrap">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-8 text-sm"
            />
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("h-8 gap-1.5 text-xs", dateRange?.from && "text-primary border-primary/30")}>
                <CalendarIcon className="h-3.5 w-3.5" />
                {dateRange?.from
                  ? dateRange.to
                    ? `${format(dateRange.from, "MMM d")} – ${format(dateRange.to, "MMM d")}`
                    : format(dateRange.from, "MMM d, yyyy")
                  : "Date range"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <div className="flex gap-1 px-3 pt-3">
                <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => applyDatePreset("7d")}>Last 7 days</Button>
                <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => applyDatePreset("30d")}>Last 30 days</Button>
                <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => applyDatePreset("month")}>This month</Button>
              </div>
              <Calendar
                mode="range"
                selected={dateRange}
                onSelect={setDateRange}
                numberOfMonths={2}
                className={cn("p-3 pointer-events-auto")}
              />
              {dateRange?.from && (
                <div className="px-3 pb-3">
                  <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => setDateRange(undefined)}>Clear</Button>
                </div>
              )}
            </PopoverContent>
          </Popover>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px] h-8 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="Waiting">Waiting</SelectItem>
              <SelectItem value="Calling...">Calling</SelectItem>
              <SelectItem value="Called">Called</SelectItem>
              <SelectItem value="Failed">Failed</SelectItem>
            </SelectContent>
          </Select>

          <Select value={intentFilter} onValueChange={setIntentFilter}>
            <SelectTrigger className="w-[150px] h-8 text-xs">
              <SelectValue placeholder="Intent" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Intents</SelectItem>
              <SelectItem value="sales_inquiry">Sales Inquiry</SelectItem>
              <SelectItem value="support">Support</SelectItem>
              <SelectItem value="billing">Billing</SelectItem>
              <SelectItem value="existing_customer">Existing Customer</SelectItem>
              <SelectItem value="wrong_number">Wrong Number</SelectItem>
              <SelectItem value="general_inquiry">General Inquiry</SelectItem>
              <SelectItem value="unknown">Unknown</SelectItem>
            </SelectContent>
          </Select>

          <Select value={directionFilter} onValueChange={setDirectionFilter}>
            <SelectTrigger className="w-[140px] h-8 text-xs">
              <SelectValue placeholder="Direction" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Directions</SelectItem>
              <SelectItem value="inbound">Inbound</SelectItem>
              <SelectItem value="outbound">Outbound</SelectItem>
            </SelectContent>
          </Select>

          {/* Sentiment range */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("h-8 gap-1.5 text-xs", sentimentActive && "text-primary border-primary/30")}>
                Sentiment {sentimentActive ? `${sentimentRange[0]}–${sentimentRange[1]}%` : ""}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-4" align="start">
              <p className="text-xs font-medium mb-3">Sentiment Score Range</p>
              <Slider
                min={0}
                max={100}
                step={5}
                value={sentimentRange}
                onValueChange={(v) => setSentimentRange(v as [number, number])}
                className="mb-2"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{sentimentRange[0]}%</span>
                <span>{sentimentRange[1]}%</span>
              </div>
            </PopoverContent>
          </Popover>

          {/* Quality range */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("h-8 gap-1.5 text-xs", qualityActive && "text-primary border-primary/30")}>
                Quality {qualityActive ? `${qualityRange[0]}–${qualityRange[1]}` : ""}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-4" align="start">
              <p className="text-xs font-medium mb-3">Call Quality Range</p>
              <Slider
                min={0}
                max={100}
                step={5}
                value={qualityRange}
                onValueChange={(v) => setQualityRange(v as [number, number])}
                className="mb-2"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{qualityRange[0]}</span>
                <span>{qualityRange[1]}</span>
              </div>
            </PopoverContent>
          </Popover>

          {/* Duration range filter */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("h-8 gap-1.5 text-xs", durationActive && "text-primary border-primary/30")}>
                <Timer className="h-3.5 w-3.5" />
                Duration {durationActive ? `${durationMin || "0"}–${durationMax || "∞"}m` : ""}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-56 p-4" align="start">
              <p className="text-xs font-medium mb-3">Duration Range (minutes)</p>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  placeholder="Min"
                  value={durationMin}
                  onChange={e => setDurationMin(e.target.value)}
                  className="h-8 text-xs"
                />
                <span className="text-xs text-muted-foreground">–</span>
                <Input
                  type="number"
                  min={0}
                  placeholder="Max"
                  value={durationMax}
                  onChange={e => setDurationMax(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              {durationActive && (
                <Button variant="ghost" size="sm" className="w-full text-xs mt-2" onClick={() => { setDurationMin(""); setDurationMax(""); }}>
                  Clear
                </Button>
              )}
            </PopoverContent>
          </Popover>

          {/* Column visibility toggle */}
          <ManageFieldsDialog columns={CALL_HISTORY_COLUMNS} visible={visibleColumns} onChange={setVisibleColumns} />

          {hasAnyFilter && (
            <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground" onClick={() => {
              setSearchQuery("");
              setIntentFilter("all");
              setDirectionFilter("all");
              setStatusFilter("all");
              setDateRange(undefined);
              setSentimentRange([0, 100]);
              setQualityRange([0, 100]);
              setDurationMin("");
              setDurationMax("");
            }}>
              Clear filters
            </Button>
          )}

          <span className="text-xs text-muted-foreground ml-auto">
            {filteredCalls.length} result{filteredCalls.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Bulk action toolbar */}
        {someSelected && (
          <div className="flex items-center gap-3 px-4 py-2 bg-primary/5 border-b border-primary/20">
            <span className="text-xs font-medium text-primary">{selectedIds.size} selected</span>
            <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={handleBulkExport}>
              <FileDown className="h-3 w-3" /> Export
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => setShowTagAssign(true)}>
              <Tag className="h-3 w-3" /> Assign Tag
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => setShowStatusUpdate(true)}>
              <RefreshCw className="h-3 w-3" /> Change Status
            </Button>
            <Button variant="destructive" size="sm" className="h-7 text-xs gap-1" onClick={() => setShowDeleteConfirm(true)}>
              <Trash2 className="h-3 w-3" /> Delete
            </Button>
            <Button variant="ghost" size="sm" className="h-7 text-xs ml-auto" onClick={clearSelection}>
              <X className="h-3 w-3 mr-1" /> Clear
            </Button>
          </div>
        )}

        {/* Spreadsheet table */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-accent/50">
                <th className="w-10 px-2 py-2 text-center border-b border-r border-border sticky top-0 bg-accent/50 z-20">
                  <Checkbox
                    checked={allPageSelected}
                    onCheckedChange={toggleSelectAll}
                    className="h-3.5 w-3.5"
                  />
                </th>
                <th className="w-8 px-2 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border sticky top-0 bg-accent/50 z-20">#</th>
                {displayColumns.map((col) => {
                  const isSortable = !!sortableColumns[col.key];
                  return (
                    <th
                      key={col.key}
                      className={cn(
                        `${col.width} px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border last:border-r-0 sticky top-0 bg-accent/50 z-20`,
                        isSortable && "cursor-pointer select-none hover:text-foreground transition-colors"
                      )}
                      onClick={() => isSortable && handleSort(col.key)}
                    >
                      <span className="inline-flex items-center">
                        {col.label}
                        <SortIcon colKey={col.key} />
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                // Loading skeleton rows
                Array.from({ length: 10 }).map((_, idx) => (
                  <tr key={`skel-${idx}`} className="border-b border-border">
                    <td className="px-2 py-1.5 border-r border-border text-center">
                      <Skeleton className="h-3.5 w-3.5 rounded-sm" />
                    </td>
                    <td className="px-2 py-1.5 border-r border-border">
                      <Skeleton className="h-3 w-5" />
                    </td>
                    {displayColumns.map(col => (
                      <td key={col.key} className="px-3 py-1.5 border-r border-border">
                        <Skeleton className="h-3 w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <>
                  {pagedCalls.map((c: any, idx: number) => (
                    <tr
                      key={c.id}
                      className={cn(
                        "border-b border-border hover:bg-accent/30 transition-colors cursor-pointer",
                        selectedIds.has(c.id) && "bg-primary/5"
                      )}
                      onClick={() => setSelected(c)}
                    >
                      <td className="px-2 py-1.5 border-r border-border text-center" onClick={e => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedIds.has(c.id)}
                          onCheckedChange={() => toggleSelectOne(c.id)}
                          className="h-3.5 w-3.5"
                        />
                      </td>
                      <td className="px-2 py-1.5 border-r border-border text-xs text-muted-foreground font-mono">
                        {page * PAGE_SIZE + idx + 1}
                      </td>
                      {displayColumns.map(col => renderCell(c, col))}
                    </tr>
                  ))}
                  {filteredCalls.length === 0 && (
                    <tr>
                      <td colSpan={displayColumns.length + 2} className="px-4 py-12 text-center text-muted-foreground">
                        {allCalls.length === 0 ? "No calls yet." : "No calls match your filters."}
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom bar with pagination */}
        <div className="flex items-center gap-3 px-4 py-2 bg-card border-t border-border">
          <Badge variant="outline" className="text-xs font-medium bg-primary/5 text-primary border-primary/20">
            calls
          </Badge>
          <span className="text-xs text-muted-foreground">
            {filteredCalls.length.toLocaleString()} total
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5 ml-auto">
              <Button variant="ghost" size="icon" className="h-7 w-7" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground min-w-[80px] text-center">
                Page {page + 1} of {totalPages}
              </span>
              <Button variant="ghost" size="icon" className="h-7 w-7" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Call detail dialog */}
      <Dialog open={!!selected} onOpenChange={(v) => { if (!v) setSelected(null); }}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">
              Call — {selected?.leads?.first_name} {selected?.leads?.last_name}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>{format(new Date(selected.created_at), "MMM d, yyyy h:mm a")}</span>
                <span>•</span>
                <span>{Math.floor((selected.duration_seconds || 0) / 60)}:{String((selected.duration_seconds || 0) % 60).padStart(2, "0")}</span>
                <span>•</span>
                <span className={`inline-flex items-center gap-1 ${(selected.direction || "outbound") === "inbound" ? "text-blue-600" : "text-emerald-600"}`}>
                  {(selected.direction || "outbound") === "inbound" ? <PhoneIncoming className="h-3 w-3" /> : <PhoneOutgoing className="h-3 w-3" />}
                  {selected.direction || "outbound"}
                </span>
                {selected.detected_intent && <><span>•</span><Badge variant="secondary" className="text-xs">{selected.detected_intent.replace(/_/g, " ")}</Badge></>}
                {selected.sentiment_score != null && (
                  <>
                    <span>•</span>
                    <span className={selected.sentiment_score >= 70 ? "text-green-600" : selected.sentiment_score >= 50 ? "text-yellow-600" : "text-red-500"}>
                      Sentiment: {selected.sentiment_score}%
                    </span>
                  </>
                )}
                {selected.call_quality_score != null && (
                  <>
                    <span>•</span>
                    <span>Quality: {selected.call_quality_score}/100</span>
                  </>
                )}
              </div>

              {selected.leads?.ai_summary && (
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                  <p className="text-xs font-medium text-primary mb-1">AI Summary</p>
                  <p className="text-sm text-foreground/90">{selected.leads.ai_summary}</p>
                </div>
              )}

              {leadTagMap[selected.leads?.id]?.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {leadTagMap[selected.leads.id].map((t, i) => (
                    <Badge key={i} variant="outline" className="text-xs">{t.name}</Badge>
                  ))}
                </div>
              )}

              {selected.recording_url && selected.recording_url.trim() !== "" ? (
                <AudioWaveformPlayer
                  src={selected.recording_url}
                  transcript={selected.transcript}
                  durationSeconds={selected.duration_seconds || undefined}
                />
              ) : selected.transcript && selected.transcript.trim() !== "" ? (
                <div className="space-y-1">
                  <p className="text-xs font-medium flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" />Transcript</p>
                  <pre className="text-sm whitespace-pre-wrap leading-relaxed text-foreground/90 bg-muted/50 rounded-lg p-3 max-h-60 overflow-y-auto">
                    {selected.transcript}
                  </pre>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No transcript available.</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk delete confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedIds.size} call(s)?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The selected call records will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={bulkDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleBulkDelete} disabled={bulkDeleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {bulkDeleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk tag assignment dialog */}
      <Dialog open={showTagAssign} onOpenChange={setShowTagAssign}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign Tag to {selectedIds.size} call(s)</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Select value={bulkTagId} onValueChange={setBulkTagId}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="Select a tag" />
              </SelectTrigger>
              <SelectContent>
                {(tags || []).map(t => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowTagAssign(false)}>Cancel</Button>
              <Button size="sm" disabled={!bulkTagId || bulkTagging} onClick={handleBulkTagAssign}>
                {bulkTagging ? "Assigning…" : "Assign"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bulk status update dialog */}
      <Dialog open={showStatusUpdate} onOpenChange={setShowStatusUpdate}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Change Status for {selectedIds.size} call(s)</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Select value={bulkStatus} onValueChange={setBulkStatus}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="Select new status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Waiting">Waiting</SelectItem>
                <SelectItem value="Calling...">Calling</SelectItem>
                <SelectItem value="Called">Called</SelectItem>
                <SelectItem value="Failed">Failed</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowStatusUpdate(false)}>Cancel</Button>
              <Button size="sm" disabled={!bulkStatus || bulkUpdatingStatus} onClick={handleBulkStatusUpdate}>
                {bulkUpdatingStatus ? "Updating…" : "Update Status"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default CallHistory;
