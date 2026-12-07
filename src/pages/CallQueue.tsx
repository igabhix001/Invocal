import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  Play, Square, Pause, SkipForward, Trash2, Loader2, Zap, Search, RotateCcw,
  Clock, ArrowUpDown, Timer, PhoneOff, ListChecks, Settings2,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { DialerMode } from "@/hooks/useAutoDialer";
import { useSubAccount } from "@/hooks/useSubAccount";
import { invokeRetellFunction } from "@/lib/retellClient";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { useColumnVisibility, type ColumnDef } from "@/components/ColumnVisibilityToggle";
import ManageFieldsDialog from "@/components/ManageFieldsDialog";

type SortField = "created_at" | "first_name" | "ai_score" | "time_preference";
type SortDir = "asc" | "desc";

const QUEUE_COLUMNS: ColumnDef[] = [
  { key: "name", label: "Name" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email", defaultVisible: false },
  { key: "companyName", label: "Company", defaultVisible: false },
  { key: "title", label: "Title", defaultVisible: false },
  { key: "status", label: "Status" },
  { key: "aiScore", label: "AI Score" },
  { key: "timePref", label: "Time Pref" },
  { key: "note", label: "Note" },
  { key: "website", label: "Website", defaultVisible: false },
  { key: "companyType", label: "Company Type", defaultVisible: false },
  { key: "companyState", label: "Company State", defaultVisible: false },
  { key: "linkedinUrl", label: "LinkedIn", defaultVisible: false },
  { key: "directPhone2", label: "Phone 2", defaultVisible: false },
  { key: "address", label: "Address", defaultVisible: false },
  { key: "city", label: "City", defaultVisible: false },
  { key: "state", label: "State", defaultVisible: false },
  { key: "zip", label: "Zip", defaultVisible: false },
  { key: "source", label: "Source", defaultVisible: false },
  { key: "reason", label: "Reason", defaultVisible: false },
  { key: "reached", label: "Reached", defaultVisible: false },
  { key: "interested", label: "Interested", defaultVisible: false },
  { key: "consent", label: "Consent", defaultVisible: false },
  { key: "followUp", label: "Follow Up", defaultVisible: false },
  { key: "aiSummary", label: "AI Summary", defaultVisible: false },
];

const MAX_CONCURRENT_CALLS = 20;

const CallQueue = () => {
  const queryClient = useQueryClient();
  const { activeSubAccountId, agency } = useSubAccount();
  const { visible: visibleCols, setVisible: setVisibleCols, isVisible } = useColumnVisibility(QUEUE_COLUMNS);

  const [dialing, setDialing] = useState(false);
  const [paused, setPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [failed, setFailed] = useState(0);
  const [dialStartTime, setDialStartTime] = useState<number | null>(null);
  const abortRef = useRef(false);
  const pauseRef = useRef(false);

  // Abort dialer on unmount (navigation away)
  useEffect(() => {
    return () => { abortRef.current = true; };
  }, []);

  // UI state
  const [skipping, setSkipping] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [dialerMode, setDialerMode] = useState<DialerMode>("sequential");
  const [concurrency, setConcurrency] = useState(3);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [callSpacingMs, setCallSpacingMs] = useState(2000);
  const [campaignFilter, setCampaignFilter] = useState<string>("all");
  const [showSkipped, setShowSkipped] = useState(false);

  // Data
  const { data: leads } = useQuery({
    queryKey: ["call-queue", showSkipped, activeSubAccountId],
    queryFn: async () => {
      const statuses = showSkipped
        ? ["Waiting", "Skipped", "Failed"]
        : ["Waiting"];
      let query = supabase
        .from("leads")
        .select("*")
        .in("status", statuses)
        .eq("consent", true)
        .order("created_at", { ascending: true });
      if (activeSubAccountId) {
        query = query.eq("sub_account_id", activeSubAccountId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const { data: dncNumbers } = useQuery({
    queryKey: ["dnc-phones", activeSubAccountId],
    queryFn: async () => {
      let query = supabase.from("dnc_numbers").select("phone");
      if (activeSubAccountId) {
        query = query.eq("sub_account_id", activeSubAccountId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return new Set((data || []).map((d) => d.phone.replace(/\D/g, "")));
    },
  });

  const { data: campaigns } = useQuery({
    queryKey: ["campaigns-list", activeSubAccountId],
    queryFn: async () => {
      let query = supabase.from("campaigns").select("id, name").order("name");
      if (activeSubAccountId) {
        query = query.eq("sub_account_id", activeSubAccountId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  const { data: campaignLeadIds } = useQuery({
    queryKey: ["campaign-lead-ids", campaignFilter],
    queryFn: async () => {
      if (campaignFilter === "all") return null;
      const { data, error } = await supabase
        .from("campaign_leads")
        .select("lead_id")
        .eq("campaign_id", campaignFilter);
      if (error) throw error;
      return new Set((data || []).map((d) => d.lead_id));
    },
    enabled: campaignFilter !== "all",
  });

  const dncSet = dncNumbers || new Set<string>();

  // Filtered + sorted queue
  const queue = useMemo(() => {
    let list = leads || [];

    // Filter out DNC numbers
    list = list.filter((l) => !dncSet.has(l.phone.replace(/\D/g, "")));

    // Campaign filter
    if (campaignFilter !== "all" && campaignLeadIds) {
      list = list.filter((l) => campaignLeadIds.has(l.id));
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (l) =>
          l.first_name?.toLowerCase().includes(q) ||
          l.last_name?.toLowerCase().includes(q) ||
          l.phone?.includes(q)
      );
    }

    // Sort
    list = [...list].sort((a, b) => {
      let av: any, bv: any;
      switch (sortField) {
        case "first_name":
          av = (a.first_name || "").toLowerCase();
          bv = (b.first_name || "").toLowerCase();
          break;
        case "ai_score":
          av = a.ai_score ?? -1;
          bv = b.ai_score ?? -1;
          break;
        case "time_preference":
          av = a.time_preference || "";
          bv = b.time_preference || "";
          break;
        default:
          av = a.created_at;
          bv = b.created_at;
      }
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

    return list;
  }, [leads, dncSet, searchQuery, sortField, sortDir, campaignFilter, campaignLeadIds]);

  // Selection helpers
  const allSelected = queue.length > 0 && selectedIds.size === queue.length;
  const toggleAll = () => {
    if (allSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(queue.map((q) => q.id)));
  };
  const toggleOne = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  // Dialer progress stats
  const elapsedSec = dialStartTime ? Math.floor((Date.now() - dialStartTime) / 1000) : 0;
  const callsPerHour = elapsedSec > 0 ? Math.round(((completed + failed) / elapsedSec) * 3600) : 0;
  const remaining = queue.length - currentIndex;
  const etaMin = callsPerHour > 0 ? Math.round((remaining / callsPerHour) * 60) : 0;

  // Live timer for progress stats
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!dialing) return;
    const iv = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(iv);
  }, [dialing]);

  // --- Actions ---

  const dialLead = async (lead: any) => {
    try {
      const targetSubAccountId = activeSubAccountId || lead.sub_account_id || null;
      const targetAgencyId = agency?.id || lead.agency_id || null;
      const data = await invokeRetellFunction<{ call?: { call_id?: string | null } }>(
        "retell-call",
        {
          phone_number: lead.phone,
          metadata: { lead_id: lead.id, lead_name: `${lead.first_name} ${lead.last_name || ""}`.trim() },
        },
        { agencyId: targetAgencyId, subAccountId: targetSubAccountId }
      );
      const retellCallId = data?.call?.call_id || null;
      await supabase.from("calls").insert({
        lead_id: lead.id,
        sub_account_id: targetSubAccountId,
        agency_id: targetAgencyId,
        transcript: "",
        recording_url: "",
        duration_seconds: 0,
        retell_call_id: retellCallId,
        call_status: "initiated",
      });
      await supabase.from("leads").update({ status: "Called" }).eq("id", lead.id);
      return { success: true, callId: retellCallId };
    } catch (err: any) {
      console.error("Dial error:", err);
      toast.error(`Failed: ${lead.first_name} — ${err.message}`);
      return { success: false, callId: null };
    }
  };

  const cancelCall = async (callId: string) => {
    try {
      await invokeRetellFunction(
        "retell-cancel-call",
        { call_id: callId },
        { agencyId: agency?.id, subAccountId: activeSubAccountId }
      );
    } catch (err) {
      console.warn("Failed to cancel surplus call:", err);
    }
  };

  /* ─── Concurrency guard: wait until active calls < cap ─── */
  const waitForSlot = async (needed = 1): Promise<boolean> => {
    const maxWait = 60_000;
    const poll = 3_000;
    const start = Date.now();
    while (Date.now() - start < maxWait) {
      if (abortRef.current) return false;
      let query = supabase
        .from("active_calls")
        .select("id", { count: "exact", head: true });
      if (activeSubAccountId) {
        query = query.eq("sub_account_id", activeSubAccountId);
      }
      const { count } = await query;
      if ((count ?? 0) + needed <= MAX_CONCURRENT_CALLS) return true;
      await new Promise((r) => setTimeout(r, poll));
    }
    toast.error("Timed out waiting for concurrency slot");
    return false;
  };

  /* ─── Wait until a specific call finishes (polls calls table for status change) ─── */
  const waitForCallToComplete = async (retellCallId: string | null): Promise<void> => {
    if (!retellCallId) return;
    const maxWait = 10 * 60_000; // 10 min max per call
    const poll = 4_000;
    const start = Date.now();
    while (Date.now() - start < maxWait) {
      if (abortRef.current) return;
      while (pauseRef.current && !abortRef.current) {
        await new Promise((r) => setTimeout(r, 300));
      }
      // Check if the call status has been updated from 'initiated' by the webhook
      const { data } = await supabase
        .from("calls")
        .select("call_status")
        .eq("retell_call_id", retellCallId)
        .maybeSingle();
      const status = data?.call_status || "initiated";
      if (status !== "initiated" && status !== "in-progress") return; // call finished
      await new Promise((r) => setTimeout(r, poll));
    }
  };

  const startDialing = async () => {
    if (queue.length === 0) { toast.info("No leads in queue"); return; }
    abortRef.current = false;
    pauseRef.current = false;
    setDialing(true);
    setPaused(false);
    setCurrentIndex(0);
    setCompleted(0);
    setFailed(0);
    setDialStartTime(Date.now());
    toast.success(`Auto-dialer started (${dialerMode}) — ${queue.length} contacts`);

    let comp = 0, fail = 0;

    if (dialerMode === "sequential") {
      for (let i = 0; i < queue.length; i++) {
        if (abortRef.current) break;
        // Pause loop
        while (pauseRef.current && !abortRef.current) {
          await new Promise((r) => setTimeout(r, 300));
        }
        if (abortRef.current) break;
        setCurrentIndex(i);
        const result = await dialLead(queue[i]);
        if (result.success) comp++; else fail++;
        setCompleted(comp);
        setFailed(fail);
        // Wait for THIS specific call to finish before dialing next
        if (result.success && result.callId && i < queue.length - 1 && !abortRef.current) {
          await waitForCallToComplete(result.callId);
        }
        // Additional spacing between calls
        if (i < queue.length - 1 && callSpacingMs > 0 && !abortRef.current) {
          await new Promise((r) => setTimeout(r, callSpacingMs));
        }
      }
    } else {
      for (let i = 0; i < queue.length; i += concurrency) {
        if (abortRef.current) break;
        while (pauseRef.current && !abortRef.current) {
          await new Promise((r) => setTimeout(r, 300));
        }
        if (abortRef.current) break;
        // Concurrency guard
        const hasSlot = await waitForSlot(Math.min(concurrency, queue.length - i));
        if (!hasSlot || abortRef.current) break;
        setCurrentIndex(i);
        const batch = queue.slice(i, i + concurrency);
        const results = await Promise.all(batch.map((l) => dialLead(l)));
        const successes = results.filter((r) => r.success && r.callId);
        if (successes.length > 1) {
          await Promise.all(successes.slice(1).map((r) => cancelCall(r.callId!)));
        }
        comp += successes.length > 0 ? 1 : 0;
        fail += successes.length === 0 ? batch.length : batch.length - 1;
        setCompleted(comp);
        setFailed(fail);
        if (i + concurrency < queue.length && callSpacingMs > 0 && !abortRef.current) {
          await new Promise((r) => setTimeout(r, callSpacingMs));
        }
      }
    }

    setDialing(false);
    setPaused(false);
    setDialStartTime(null);
    if (!abortRef.current) toast.success(`Done — ${comp} called, ${fail} failed`);
    else toast.info(`Stopped after ${comp} calls`);
    queryClient.invalidateQueries({ queryKey: ["call-queue"] });
  };

  const stopDialing = () => { abortRef.current = true; setDialing(false); setPaused(false); };
  const togglePause = () => {
    const next = !pauseRef.current;
    pauseRef.current = next;
    setPaused(next);
    toast.info(next ? "Dialer paused" : "Dialer resumed");
  };

  const skipLead = async (leadId: string) => {
    setSkipping(leadId);
    await supabase.from("leads").update({ status: "Skipped" }).eq("id", leadId);
    toast.success("Skipped");
    setSkipping(null);
    queryClient.invalidateQueries({ queryKey: ["call-queue"] });
  };

  const removeLead = async (leadId: string) => {
    setRemoving(leadId);
    await supabase.from("leads").update({ status: "Removed" }).eq("id", leadId);
    toast.success("Removed");
    setRemoving(null);
    queryClient.invalidateQueries({ queryKey: ["call-queue"] });
  };

  const bulkAction = async (action: "skip" | "remove" | "requeue") => {
    if (selectedIds.size === 0) { toast.info("No leads selected"); return; }
    const ids = Array.from(selectedIds);
    const newStatus = action === "skip" ? "Skipped" : action === "remove" ? "Removed" : "Waiting";
    await supabase.from("leads").update({ status: newStatus }).in("id", ids);
    toast.success(`${ids.length} leads ${action === "requeue" ? "re-queued" : action + "ped"}`);
    setSelectedIds(new Set());
    queryClient.invalidateQueries({ queryKey: ["call-queue"] });
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortField(field); setSortDir("asc"); }
  };

  const dncCount = (leads || []).filter((l) => dncSet.has(l.phone.replace(/\D/g, ""))).length;

  return (
    <DashboardLayout
      title="Call Queue"
      subtitle="Leads queued for calling"
      actions={
        <div className="flex items-center gap-2">
          <Select value={dialerMode} onValueChange={(v) => setDialerMode(v as DialerMode)}>
            <SelectTrigger className="w-[130px] h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sequential">Sequential</SelectItem>
              <SelectItem value="power">
                <span className="flex items-center gap-1"><Zap className="h-3 w-3" /> Power</span>
              </SelectItem>
            </SelectContent>
          </Select>
          {dialerMode === "power" && (
            <Select value={String(concurrency)} onValueChange={(v) => setConcurrency(Number(v))}>
              <SelectTrigger className="w-[70px] h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[2, 3, 4, 5].map((n) => <SelectItem key={n} value={String(n)}>{n}x</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          {dialing ? (
            <>
              <Button size="sm" variant="outline" onClick={togglePause}>
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </Button>
              <Button size="sm" variant="destructive" onClick={stopDialing}>
                <Square className="h-4 w-4 mr-1" /> Stop
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={startDialing} disabled={queue.length === 0}>
              <Play className="h-4 w-4 mr-1" /> Start Dialing
            </Button>
          )}
        </div>
      }
    >
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* Stats bar — matches Call History & Contacts pattern */}
        <div className="flex items-center gap-4 px-4 py-3 bg-card border-b border-border overflow-x-auto -mx-4 -mt-4 mb-4">
          {[
            { l: "In Queue", v: String(queue.length), color: "text-foreground", bg: "bg-secondary" },
            { l: "DNC Filtered", v: String(dncCount), color: "text-destructive", bg: "bg-destructive/10" },
            { l: "Mode", v: dialerMode === "power" ? `Power ${concurrency}x` : "Sequential", color: "text-foreground", bg: "bg-secondary" },
            { l: "Spacing", v: `${(callSpacingMs / 1000).toFixed(1)}s`, color: "text-foreground", bg: "bg-secondary" },
            ...(dialing
              ? [
                  { l: "Progress", v: `${completed + failed}/${queue.length}`, color: "text-primary", bg: "bg-primary/10" },
                  { l: "Rate", v: `${callsPerHour}/hr`, color: "text-primary", bg: "bg-primary/10" },
                ]
              : [
                  { l: "Selected", v: String(selectedIds.size), color: "text-foreground", bg: "bg-secondary" },
                  { l: "Campaign", v: campaignFilter === "all" ? "All" : (campaigns?.find(c => c.id === campaignFilter)?.name || "—"), color: "text-foreground", bg: "bg-secondary" },
                ]),
          ].map((s) => (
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
        </div>

        {/* Dialer progress bar */}
        {dialing && (
          <Card className="border-primary/50">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`h-3 w-3 rounded-full ${paused ? "bg-yellow-500" : "bg-primary"} animate-pulse`} />
                  <span className="text-sm font-medium">
                    {paused ? "Paused" : "Dialing"} — {currentIndex + 1} of {queue.length}
                    {queue[currentIndex] && (
                      <span className="text-muted-foreground ml-2">
                        {queue[currentIndex].first_name} {queue[currentIndex].last_name}
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="text-green-600 font-medium">{completed} ✓</span>
                  <span className="text-destructive font-medium">{failed} ✗</span>
                  <span><Timer className="h-3 w-3 inline mr-1" />~{etaMin}m left</span>
                </div>
              </div>
              <div className="w-full bg-muted rounded-full h-1.5">
                <div
                  className="bg-primary h-1.5 rounded-full transition-all"
                  style={{ width: `${Math.round(((completed + failed) / queue.length) * 100)}%` }}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Filter bar */}
        <div className="flex items-center gap-2 px-4 py-2.5 bg-card border-b border-border flex-wrap -mx-4">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name or phone…"
              className="pl-8 h-8 text-xs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <Select value={campaignFilter} onValueChange={setCampaignFilter}>
            <SelectTrigger className="w-[150px] h-8 text-xs">
              <SelectValue placeholder="All campaigns" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Campaigns</SelectItem>
              {(campaigns || []).map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant={showSkipped ? "secondary" : "outline"}
            size="sm"
            className="h-8 text-xs"
            onClick={() => setShowSkipped(!showSkipped)}
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1" />
            {showSkipped ? "Showing Skipped" : "Show Skipped"}
          </Button>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs">
                <Settings2 className="h-3.5 w-3.5 mr-1" /> Spacing
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64">
              <p className="text-xs font-medium mb-2">Call spacing: {(callSpacingMs / 1000).toFixed(1)}s</p>
              <Slider
                min={0}
                max={10000}
                step={500}
                value={[callSpacingMs]}
                onValueChange={([v]) => setCallSpacingMs(v)}
              />
              <p className="text-xs text-muted-foreground mt-1">Delay between each dial to avoid carrier flagging</p>
            </PopoverContent>
          </Popover>

          <ManageFieldsDialog columns={QUEUE_COLUMNS} visible={visibleCols} onChange={setVisibleCols} />

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-1 ml-auto">
              <Badge variant="secondary" className="text-xs">{selectedIds.size} selected</Badge>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => bulkAction("skip")}>
                <SkipForward className="h-3 w-3 mr-1" /> Skip
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs text-destructive" onClick={() => bulkAction("remove")}>
                <Trash2 className="h-3 w-3 mr-1" /> Remove
              </Button>
              {showSkipped && (
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => bulkAction("requeue")}>
                  <RotateCcw className="h-3 w-3 mr-1" /> Re-queue
                </Button>
              )}
            </div>
          )}

          {!selectedIds.size && (
            <span className="text-xs text-muted-foreground ml-auto">
              {queue.length} result{queue.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            {queue.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox checked={allSelected} onCheckedChange={toggleAll} disabled={dialing} />
                    </TableHead>
                    {isVisible("name") && <TableHead className="cursor-pointer" onClick={() => toggleSort("first_name")}>Name <ArrowUpDown className="h-3 w-3 inline ml-1" /></TableHead>}
                    {isVisible("phone") && <TableHead>Phone</TableHead>}
                    {isVisible("email") && <TableHead>Email</TableHead>}
                    {isVisible("companyName") && <TableHead>Company</TableHead>}
                    {isVisible("title") && <TableHead>Title</TableHead>}
                    {isVisible("status") && <TableHead>Status</TableHead>}
                    {isVisible("aiScore") && <TableHead className="cursor-pointer" onClick={() => toggleSort("ai_score")}>AI Score <ArrowUpDown className="h-3 w-3 inline ml-1" /></TableHead>}
                    {isVisible("timePref") && <TableHead className="cursor-pointer" onClick={() => toggleSort("time_preference")}>Time Pref <ArrowUpDown className="h-3 w-3 inline ml-1" /></TableHead>}
                    {isVisible("note") && <TableHead>Note</TableHead>}
                    {isVisible("website") && <TableHead>Website</TableHead>}
                    {isVisible("companyType") && <TableHead>Type</TableHead>}
                    {isVisible("companyState") && <TableHead>State</TableHead>}
                    {isVisible("linkedinUrl") && <TableHead>LinkedIn</TableHead>}
                    {isVisible("directPhone2") && <TableHead>Phone 2</TableHead>}
                    {isVisible("reason") && <TableHead>Reason</TableHead>}
                    {isVisible("reached") && <TableHead>Reached</TableHead>}
                    {isVisible("interested") && <TableHead>Interested</TableHead>}
                    {isVisible("consent") && <TableHead>Consent</TableHead>}
                    {isVisible("followUp") && <TableHead>Follow Up</TableHead>}
                    {isVisible("address") && <TableHead>Address</TableHead>}
                    {isVisible("city") && <TableHead>City</TableHead>}
                    {isVisible("state") && <TableHead>State</TableHead>}
                    {isVisible("zip") && <TableHead>Zip</TableHead>}
                    {isVisible("source") && <TableHead>Source</TableHead>}
                    {isVisible("aiSummary") && <TableHead>AI Summary</TableHead>}
                    <TableHead className="w-20"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queue.map((q, idx) => (
                    <TableRow
                      key={q.id}
                      className={dialing && idx === currentIndex ? "bg-primary/5" : ""}
                    >
                      <TableCell>
                        <Checkbox
                          checked={selectedIds.has(q.id)}
                          onCheckedChange={() => toggleOne(q.id)}
                          disabled={dialing}
                        />
                      </TableCell>
                      {isVisible("name") && <TableCell className="font-medium">{q.first_name} {q.last_name}</TableCell>}
                      {isVisible("phone") && <TableCell className="text-muted-foreground font-mono text-xs">{q.phone}</TableCell>}
                      {isVisible("email") && <TableCell className="text-xs">{q.email || "—"}</TableCell>}
                      {isVisible("companyName") && <TableCell className="text-xs">{q.company_name || "—"}</TableCell>}
                      {isVisible("title") && <TableCell className="text-xs">{q.title || "—"}</TableCell>}
                      {isVisible("status") && <TableCell><Badge variant="outline" className="text-xs">{q.status}</Badge></TableCell>}
                      {isVisible("aiScore") && <TableCell>{q.ai_score != null ? <Badge variant="secondary" className="text-xs">{q.ai_score}</Badge> : "—"}</TableCell>}
                      {isVisible("timePref") && <TableCell className="text-xs">{q.time_preference || "—"}</TableCell>}
                      {isVisible("note") && <TableCell className="text-muted-foreground text-xs max-w-[120px] truncate">{q.note || "—"}</TableCell>}
                      {isVisible("website") && <TableCell className="text-xs">{q.website || "—"}</TableCell>}
                      {isVisible("companyType") && <TableCell className="text-xs">{q.company_type || "—"}</TableCell>}
                      {isVisible("companyState") && <TableCell className="text-xs">{q.company_state || "—"}</TableCell>}
                      {isVisible("linkedinUrl") && <TableCell className="text-xs max-w-[120px] truncate">{q.linkedin_url || "—"}</TableCell>}
                      {isVisible("directPhone2") && <TableCell className="text-xs">{q.direct_phone_2 || "—"}</TableCell>}
                      {isVisible("reason") && <TableCell className="text-xs">{q.reason || "—"}</TableCell>}
                      {isVisible("reached") && <TableCell className="text-xs">{q.reached || "—"}</TableCell>}
                      {isVisible("interested") && <TableCell className="text-xs">{q.interested || "—"}</TableCell>}
                      {isVisible("consent") && <TableCell className="text-xs">{q.consent ? "✅" : "❌"}</TableCell>}
                      {isVisible("followUp") && <TableCell className="text-xs">{q.follow_up || "—"}</TableCell>}
                      {isVisible("address") && <TableCell className="text-xs">{(q as any).address || "—"}</TableCell>}
                      {isVisible("city") && <TableCell className="text-xs">{(q as any).city || "—"}</TableCell>}
                      {isVisible("state") && <TableCell className="text-xs">{(q as any).state || "—"}</TableCell>}
                      {isVisible("zip") && <TableCell className="text-xs">{(q as any).zip || "—"}</TableCell>}
                      {isVisible("source") && <TableCell className="text-xs">{q.source || "—"}</TableCell>}
                      {isVisible("aiSummary") && <TableCell className="text-xs max-w-[150px] truncate">{q.ai_summary || "—"}</TableCell>}
                      <TableCell>
                        <div className="flex gap-1">
                          {q.status === "Skipped" || q.status === "Failed" ? (
                            <Button
                              variant="ghost" size="icon" className="h-7 w-7"
                              onClick={async () => {
                                await supabase.from("leads").update({ status: "Waiting" }).eq("id", q.id);
                                toast.success("Re-queued");
                                queryClient.invalidateQueries({ queryKey: ["call-queue"] });
                              }}
                              disabled={dialing}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost" size="icon" className="h-7 w-7"
                              onClick={() => skipLead(q.id)}
                              disabled={!!skipping || dialing}
                            >
                              {skipping === q.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <SkipForward className="h-3.5 w-3.5" />}
                            </Button>
                          )}
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                            onClick={() => removeLead(q.id)}
                            disabled={!!removing || dialing}
                          >
                            {removing === q.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">No leads in queue</p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default CallQueue;
