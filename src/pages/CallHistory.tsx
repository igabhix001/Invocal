import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Play, FileText, Download, Clock, ChevronLeft, ChevronRight,
  Search, CalendarIcon, ArrowUpDown, ArrowUp, ArrowDown,
  PhoneIncoming, PhoneOutgoing, FileDown,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, isToday, isWithinInterval, startOfDay, endOfDay } from "date-fns";
import { useState, useMemo, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";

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

const columns = [
  { key: "firstName", label: "First Name", width: "w-28" },
  { key: "lastName", label: "Last Name", width: "w-28" },
  { key: "phone", label: "Phone", width: "w-32" },
  { key: "direction", label: "Direction", width: "w-24" },
  { key: "status", label: "Status", width: "w-36" },
  { key: "tags", label: "Tags", width: "w-36" },
  { key: "date", label: "Date", width: "w-32" },
  { key: "duration", label: "Duration", width: "w-20" },
  { key: "intent", label: "Intent", width: "w-28" },
  { key: "sentiment", label: "Sentiment", width: "w-24" },
  { key: "quality", label: "Quality", width: "w-20" },
  { key: "aiScore", label: "AI Score", width: "w-20" },
  { key: "summary", label: "AI Summary", width: "w-48" },
  { key: "note", label: "Note", width: "w-48" },
  { key: "reached", label: "Reached?", width: "w-24" },
  { key: "interested", label: "Interested?", width: "w-24" },
  { key: "recording", label: "Recording", width: "w-20" },
];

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
  const headers = ["First Name", "Last Name", "Phone", "Direction", "Status", "Tags", "Date", "Duration (s)", "Intent", "Sentiment", "Quality", "AI Score", "Summary", "Note", "Reached", "Interested", "Recording URL"];
  const csvRows = rows.map(c => {
    const lead = c.leads;
    const tags = (leadTagMap[lead?.id] || []).map(t => t.name).join("; ");
    return [
      lead?.first_name || "", lead?.last_name || "", lead?.phone || "",
      c.direction || "outbound", lead?.status || "", tags,
      format(new Date(c.created_at), "yyyy-MM-dd HH:mm:ss"),
      String(c.duration_seconds || 0), c.detected_intent || "",
      c.sentiment_score != null ? String(c.sentiment_score) : "",
      c.call_quality_score != null ? String(c.call_quality_score) : "",
      lead?.ai_score != null ? String(lead.ai_score) : "",
      lead?.ai_summary || "", lead?.note || "", lead?.reached || "", lead?.interested || "",
      c.recording_url || "",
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
  const [selected, setSelected] = useState<any>(null);
  const [page, setPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [intentFilter, setIntentFilter] = useState("all");
  const [directionFilter, setDirectionFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const queryClient = useQueryClient();

  const { data: calls } = useQuery({
    queryKey: ["call-history"],
    queryFn: async () => {
      const PAGE = 1000;
      let all: any[] = [];
      let from = 0;
      let done = false;
      while (!done) {
        const { data, error } = await supabase
          .from("calls")
          .select("*, leads(id, first_name, last_name, phone, status, ai_summary, ai_score, note, reached, interested)")
          .order("created_at", { ascending: false })
          .range(from, from + PAGE - 1);
        if (error) throw error;
        if (!data || data.length === 0) done = true;
        else { all = all.concat(data); if (data.length < PAGE) done = true; else from += PAGE; }
      }
      return all;
    },
  });

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel("calls-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "calls" }, () => {
        queryClient.invalidateQueries({ queryKey: ["call-history"] });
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

  // Filtered + sorted data
  const filteredCalls = useMemo(() => {
    let result = calls || [];

    // Text search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(c => {
        const lead = c.leads;
        const name = `${lead?.first_name || ""} ${lead?.last_name || ""}`.toLowerCase();
        const phone = (lead?.phone || "").toLowerCase();
        return name.includes(q) || phone.includes(q);
      });
    }

    // Intent filter
    if (intentFilter !== "all") {
      result = result.filter(c => c.detected_intent === intentFilter);
    }

    // Direction filter
    if (directionFilter !== "all") {
      result = result.filter(c => (c.direction || "outbound") === directionFilter);
    }

    // Date range
    if (dateRange?.from) {
      result = result.filter(c => {
        const d = new Date(c.created_at);
        const from = startOfDay(dateRange.from!);
        const to = dateRange.to ? endOfDay(dateRange.to) : endOfDay(dateRange.from!);
        return isWithinInterval(d, { start: from, end: to });
      });
    }

    // Sort
    result = [...result].sort((a, b) => {
      const va = getSortValue(a, sortKey);
      const vb = getSortValue(b, sortKey);
      return sortDir === "asc" ? va - vb : vb - va;
    });

    return result;
  }, [calls, searchQuery, intentFilter, directionFilter, dateRange, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredCalls.length / PAGE_SIZE));
  const pagedCalls = useMemo(() => filteredCalls.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), [filteredCalls, page]);

  // Reset page when filters change
  useEffect(() => { setPage(0); }, [searchQuery, intentFilter, directionFilter, dateRange, sortKey, sortDir]);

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

  const renderCell = (c: any, col: typeof columns[number]) => {
    const lead = c.leads;
    const cellBase = "px-3 py-1.5 border-r border-border text-xs";

    switch (col.key) {
      case "firstName":
        return <td key={col.key} className={`${cellBase} font-medium cursor-pointer`} onClick={() => setSelected(c)}>{lead?.first_name || "—"}</td>;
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
          <div className="ml-auto">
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

          {(searchQuery || intentFilter !== "all" || directionFilter !== "all" || dateRange?.from) && (
            <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground" onClick={() => {
              setSearchQuery("");
              setIntentFilter("all");
              setDirectionFilter("all");
              setDateRange(undefined);
            }}>
              Clear filters
            </Button>
          )}

          <span className="text-xs text-muted-foreground ml-auto">
            {filteredCalls.length} result{filteredCalls.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Spreadsheet table */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-accent/50">
                <th className="w-8 px-2 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border sticky top-0 bg-accent/50 z-20">#</th>
                {columns.map((col) => {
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
              {pagedCalls.map((c: any, idx: number) => (
                <tr
                  key={c.id}
                  className="border-b border-border hover:bg-accent/30 transition-colors cursor-pointer"
                  onClick={() => setSelected(c)}
                >
                  <td className="px-2 py-1.5 border-r border-border text-xs text-muted-foreground font-mono">
                    {page * PAGE_SIZE + idx + 1}
                  </td>
                  {columns.map(col => renderCell(c, col))}
                </tr>
              ))}
              {filteredCalls.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 1} className="px-4 py-12 text-center text-muted-foreground">
                    {allCalls.length === 0 ? "No calls yet." : "No calls match your filters."}
                  </td>
                </tr>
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

              {selected.recording_url && selected.recording_url.trim() !== "" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium flex items-center gap-1.5"><Play className="h-3.5 w-3.5" />Recording</p>
                    <Button size="sm" variant="outline" asChild>
                      <a href={selected.recording_url} download target="_blank" rel="noopener noreferrer">
                        <Download className="h-3.5 w-3.5 mr-1" />Download
                      </a>
                    </Button>
                  </div>
                  <audio controls className="w-full h-10" preload="none" key={selected.recording_url}>
                    <source src={selected.recording_url} />
                    Your browser does not support audio playback.
                  </audio>
                </div>
              )}

              {selected.transcript && selected.transcript.trim() !== "" ? (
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
    </DashboardLayout>
  );
};

export default CallHistory;
