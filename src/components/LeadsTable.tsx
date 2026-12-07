import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, Trash2, Plus, X, Users, Tag, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, ArrowUpDown, RefreshCw, CalendarCheck, Phone, Loader2, GitMerge } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSubAccount } from "@/hooks/useSubAccount";
import { invokeRetellFunction } from "@/lib/retellClient";
import { toast } from "sonner";
import ManageFieldsDialog from "@/components/ManageFieldsDialog";
import LeadTagPicker, { type TagInfo } from "@/components/LeadTagPicker";
import LeadMergeDialog from "@/components/LeadMergeDialog";
import { useNavigate } from "react-router-dom";

export interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  companyName: string;
  title: string;
  website: string;
  companyType: string;
  companyState: string;
  linkedinUrl: string;
  directPhone2: string;
  reason: string;
  consent: boolean;
  status: string;
  reached: string;
  interested: string;
  timePreference: string;
  followUp: string;
  note: string;
  source?: string;
  childName?: string;
  childAge?: string;
  childGender?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  aiScore?: number | null;
  aiSummary?: string | null;
  lastCallIntent?: string | null;
  lastCallSentiment?: number | null;
  lastCallDate?: string | null;
}

export interface ListInfo {
  id: string;
  name: string;
}

interface LeadsTableProps {
  leads: Lead[];
  currentCallId?: string | null;
  onUpdateLead?: (id: string, field: keyof Lead, value: string) => void;
  onViewTranscript?: (lead: Lead) => void;
  onLeadClick?: (lead: Lead) => void;
  onAddLead?: (lead: Omit<Lead, "id">) => void;
  onDeleteLeads?: (ids: string[]) => void;
  leadListMap?: Record<string, string[]>;
  availableLists?: ListInfo[];
  onAssignToList?: (leadIds: string[], listId: string) => void;
  leadTagMap?: Record<string, TagInfo[]>;
  allTags?: TagInfo[];
  onToggleTag?: (leadId: string, tagId: string, assigned: boolean) => void;
  onBulkAssignTag?: (leadIds: string[], tagId: string) => void;
  leadHasBooking?: Record<string, boolean>;
  isLoading?: boolean;
  enableClickToCall?: boolean;
  selectedIds?: Set<string>;
  onSelectedIdsChange?: (ids: Set<string>) => void;
}

const PAGE_SIZE = 100;

const StatusBadge = ({ status }: { status: string }) => {
  const variants: Record<string, string> = {
    "Waiting": "bg-[hsl(var(--status-waiting))]/10 text-[hsl(var(--status-waiting))] border-[hsl(var(--status-waiting))]/20",
    "New": "bg-blue-500/10 text-blue-600 border-blue-500/20",
    "Calling": "bg-primary/10 text-primary border-primary/20 animate-pulse",
    "Calling...": "bg-primary/10 text-primary border-primary/20 animate-pulse",
    "Called": "bg-[hsl(var(--status-success))]/10 text-[hsl(var(--status-success))] border-[hsl(var(--status-success))]/20",
    "Contacted": "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
    "Interested": "bg-amber-500/10 text-amber-600 border-amber-500/20",
    "Booked": "bg-violet-500/10 text-violet-600 border-violet-500/20",
    "Enrolled": "bg-green-600/10 text-green-700 border-green-600/20",
    "Not Interested": "bg-gray-400/10 text-gray-500 border-gray-400/20",
    "Voicemail": "bg-orange-400/10 text-orange-500 border-orange-400/20",
    "Failed": "bg-[hsl(var(--status-failed))]/10 text-[hsl(var(--status-failed))] border-[hsl(var(--status-failed))]/20",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${variants[status] || "bg-secondary/50 text-secondary-foreground border-border"}`}>
      {status}
    </span>
  );
};

const ConsentBadge = ({ value }: { value: boolean }) => (
  <span className={`text-xs font-mono font-semibold ${value ? "text-[hsl(var(--status-success))]" : "text-[hsl(var(--status-failed))]"}`}>
    {value ? "TRUE" : "FALSE"}
  </span>
);

type CellAddress = { row: number; col: number };
type SortDir = "asc" | "desc";

const ALL_COLUMNS = [
  { key: "firstName", label: "First Name", width: "w-28", editable: true },
  { key: "lastName", label: "Last Name", width: "w-28", editable: true },
  { key: "phone", label: "Phone 1", width: "w-32", editable: true },
  { key: "email", label: "Email", width: "w-40", editable: true },
  { key: "childName", label: "Child Name", width: "w-28", editable: true },
  { key: "childAge", label: "Child Age", width: "w-20", editable: true },
  { key: "childGender", label: "Child Gender", width: "w-24", editable: true, defaultVisible: false },
  { key: "companyName", label: "Company", width: "w-36", editable: true, defaultVisible: false },
  { key: "title", label: "Title", width: "w-28", editable: true, defaultVisible: false },
  { key: "status", label: "Status", width: "w-40", editable: true },
  { key: "lists", label: "Lists", width: "w-36", editable: false },
  { key: "tags", label: "Tags", width: "w-36", editable: false },
  { key: "lastCallIntent", label: "Intent", width: "w-28", editable: false },
  { key: "lastCallSentiment", label: "Sentiment", width: "w-24", editable: false },
  { key: "lastCallDate", label: "Last Called", width: "w-28", editable: false },
  { key: "aiScore", label: "AI Score", width: "w-20", editable: false },
  { key: "aiSummary", label: "AI Summary", width: "w-48", editable: false },
  { key: "reason", label: "Reason", width: "w-48", editable: true },
  { key: "consent", label: "Consent", width: "w-20", editable: true },
  { key: "reached", label: "Reached?", width: "w-24", editable: true },
  { key: "interested", label: "Interested?", width: "w-24", editable: true },
  { key: "timePreference", label: "Time Preference", width: "w-32", editable: true },
  { key: "followUp", label: "Follow Up", width: "w-28", editable: true },
  { key: "note", label: "Note", width: "w-48", editable: true },
  { key: "website", label: "Website", width: "w-36", editable: true },
  { key: "companyType", label: "Company Type", width: "w-28", editable: true },
  { key: "companyState", label: "Company State", width: "w-24", editable: true },
  { key: "linkedinUrl", label: "LinkedIn", width: "w-36", editable: true },
  { key: "directPhone2", label: "Phone 2", width: "w-32", editable: true },
  { key: "address", label: "Address", width: "w-36", editable: true, defaultVisible: false },
  { key: "city", label: "City", width: "w-24", editable: true, defaultVisible: false },
  { key: "state", label: "State", width: "w-20", editable: true, defaultVisible: false },
  { key: "zip", label: "Zip", width: "w-20", editable: true, defaultVisible: false },
  { key: "source", label: "Source", width: "w-24", editable: false, defaultVisible: false },
];

const EMPTY_NEW_LEAD = {
  firstName: "", lastName: "", phone: "", email: "", companyName: "", title: "",
  website: "", companyType: "", companyState: "", linkedinUrl: "", directPhone2: "",
  reason: "", consent: true, status: "Waiting",
  reached: "", interested: "", timePreference: "", followUp: "", note: "",
  address: "", city: "", state: "", zip: "",
};

const SORTABLE_KEYS = new Set(["firstName", "lastName", "phone", "status", "aiScore", "lastCallSentiment", "lastCallDate", "reason", "consent", "reached", "interested"]);

const LeadsTable = ({ leads, currentCallId, onUpdateLead, onViewTranscript, onLeadClick, onAddLead, onDeleteLeads, leadListMap, availableLists, onAssignToList, leadTagMap, allTags, onToggleTag, onBulkAssignTag, leadHasBooking, isLoading, enableClickToCall = true, selectedIds: controlledSelectedIds, onSelectedIdsChange }: LeadsTableProps) => {
  const nav = useNavigate();
  const { agency, activeSubAccountId } = useSubAccount();
  const [callingLeadId, setCallingLeadId] = useState<string | null>(null);

  const handleClickToCall = async (lead: Lead) => {
    if (!lead.phone || callingLeadId) return;
    setCallingLeadId(lead.id);
    onUpdateLead?.(lead.id, "status", "Calling");
    try {
      const data = await invokeRetellFunction<{ call?: { call_id?: string } }>(
        "retell-call",
        {
          phone_number: lead.phone,
          metadata: { lead_id: lead.id, lead_name: `${lead.firstName} ${lead.lastName}`.trim() },
        },
        { agencyId: agency?.id, subAccountId: activeSubAccountId },
      );
      const retellCallId = data?.call?.call_id || null;
      await supabase.from("calls").insert({
        lead_id: lead.id,
        transcript: "",
        recording_url: "",
        duration_seconds: 0,
        retell_call_id: retellCallId,
        call_status: "initiated",
        ...(activeSubAccountId ? { sub_account_id: activeSubAccountId } : {}),
        ...(agency?.id ? { agency_id: agency.id } : {}),
      } as any);
      toast.success(`Calling ${lead.firstName} ${lead.lastName}…`);
    } catch (err: any) {
      toast.error(`Call failed: ${err.message}`);
      onUpdateLead?.(lead.id, "status", "Failed");
    } finally {
      setCallingLeadId(null);
    }
  };
  const [selected, setSelected] = useState<CellAddress | null>(null);
  const [editing, setEditing] = useState<CellAddress | null>(null);
  const [draft, setDraft] = useState("");
  const [internalSelectedIds, setInternalSelectedIds] = useState<Set<string>>(new Set());
  const selectedIds = controlledSelectedIds ?? internalSelectedIds;
  const setSelectedIds = useCallback((updater: Set<string> | ((prev: Set<string>) => Set<string>)) => {
    const next = typeof updater === "function" ? updater(selectedIds) : updater;
    if (onSelectedIdsChange) onSelectedIdsChange(next);
    else setInternalSelectedIds(next);
  }, [selectedIds, onSelectedIdsChange]);
  const [showAddRow, setShowAddRow] = useState(false);
  const [newLead, setNewLead] = useState(EMPTY_NEW_LEAD);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignListId, setAssignListId] = useState("");
  const [bulkTagOpen, setBulkTagOpen] = useState(false);
  const [bulkTagId, setBulkTagId] = useState("");
  const [page, setPage] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Note popover
  const [notePopover, setNotePopover] = useState<{ leadId: string; value: string } | null>(null);

  // Sorting
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  // Column visibility & order
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ALL_COLUMNS.filter(c => (c as any).defaultVisible !== false).map(c => c.key)));
  const [columnOrder, setColumnOrder] = useState<string[]>(() => ALL_COLUMNS.map(c => c.key));

  // Bulk status
  const [bulkStatusOpen, setBulkStatusOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState("");

  // Bulk delete confirmation
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);

  const columns = useMemo(() => {
    const orderMap = new Map(columnOrder.map((key, idx) => [key, idx]));
    return ALL_COLUMNS
      .filter(c => visibleColumns.has(c.key))
      .sort((a, b) => (orderMap.get(a.key) ?? 999) - (orderMap.get(b.key) ?? 999));
  }, [visibleColumns, columnOrder]);

  const toggleSort = (key: string) => {
    if (!SORTABLE_KEYS.has(key)) return;
    if (sortKey === key) {
      if (sortDir === "asc") setSortDir("desc");
      else { setSortKey(null); setSortDir("asc"); }
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const sortedLeads = useMemo(() => {
    if (!sortKey) return leads;
    const arr = [...leads];
    arr.sort((a, b) => {
      const av = (a as any)[sortKey];
      const bv = (b as any)[sortKey];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "number" && typeof bv === "number") return sortDir === "asc" ? av - bv : bv - av;
      if (typeof av === "boolean" && typeof bv === "boolean") return sortDir === "asc" ? (av === bv ? 0 : av ? -1 : 1) : (av === bv ? 0 : av ? 1 : -1);
      const sa = String(av).toLowerCase();
      const sb = String(bv).toLowerCase();
      return sortDir === "asc" ? sa.localeCompare(sb) : sb.localeCompare(sa);
    });
    return arr;
  }, [leads, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedLeads.length / PAGE_SIZE));
  const pagedLeads = useMemo(() => sortedLeads.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), [sortedLeads, page]);

  useEffect(() => {
    if (page >= totalPages) setPage(Math.max(0, totalPages - 1));
  }, [totalPages, page]);

  const isEditable = (col: number) => columns[col]?.editable && !!onUpdateLead;

  const startEditing = useCallback((row: number, col: number, currentValue: string) => {
    if (!columns[col]?.editable || !onUpdateLead) return;
    setEditing({ row, col });
    setDraft(currentValue);
  }, [columns, onUpdateLead]);

  const commitEdit = useCallback(() => {
    if (!editing) return;
    const lead = pagedLeads[editing.row];
    const field = columns[editing.col].key as keyof Lead;
    const currentValue = String(lead[field] || "");
    if (draft !== currentValue && onUpdateLead) {
      onUpdateLead(lead.id, field, draft);
    }
    setEditing(null);
  }, [editing, draft, pagedLeads, columns, onUpdateLead]);

  const cancelEdit = useCallback(() => { setEditing(null); }, []);

  const getCellValue = (lead: Lead, col: number): string => {
    const field = columns[col].key as keyof Lead;
    if (field === "lists" as any) return "";
    return String(lead[field] || "");
  };

  const moveSelection = useCallback((dRow: number, dCol: number) => {
    setSelected(prev => {
      if (!prev) return { row: 0, col: 0 };
      const newRow = Math.max(0, Math.min(pagedLeads.length - 1, prev.row + dRow));
      const newCol = Math.max(0, Math.min(columns.length - 1, prev.col + dCol));
      return { row: newRow, col: newCol };
    });
  }, [pagedLeads.length, columns.length]);

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus();
  }, [editing]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (showAddRow) return;
      if (editing) {
        if (e.key === "Escape") { cancelEdit(); e.preventDefault(); }
        if (e.key === "Enter") { commitEdit(); moveSelection(1, 0); e.preventDefault(); }
        if (e.key === "Tab") { e.preventDefault(); commitEdit(); moveSelection(0, e.shiftKey ? -1 : 1); }
        return;
      }
      if (!selected) return;
      switch (e.key) {
        case "ArrowUp": moveSelection(-1, 0); e.preventDefault(); break;
        case "ArrowDown": moveSelection(1, 0); e.preventDefault(); break;
        case "ArrowLeft": moveSelection(0, -1); e.preventDefault(); break;
        case "ArrowRight": moveSelection(0, 1); e.preventDefault(); break;
        case "Tab": e.preventDefault(); moveSelection(0, e.shiftKey ? -1 : 1); break;
        case "Enter":
          if (isEditable(selected.col)) startEditing(selected.row, selected.col, getCellValue(pagedLeads[selected.row], selected.col));
          e.preventDefault(); break;
        case "Escape": setSelected(null); e.preventDefault(); break;
        case "F2":
          if (isEditable(selected.col)) startEditing(selected.row, selected.col, getCellValue(pagedLeads[selected.row], selected.col));
          e.preventDefault(); break;
        case "Delete": case "Backspace":
          if (isEditable(selected.col)) startEditing(selected.row, selected.col, "");
          e.preventDefault(); break;
        default:
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && isEditable(selected.col)) {
            startEditing(selected.row, selected.col, "");
            setDraft(e.key);
            e.preventDefault();
          }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selected, editing, pagedLeads, showAddRow, moveSelection, startEditing, commitEdit, cancelEdit, columns]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    const pageIds = pagedLeads.map(l => l.id);
    const allPageSelected = pageIds.every(id => selectedIds.has(id));
    if (allPageSelected) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        pageIds.forEach(id => next.delete(id));
        return next;
      });
    } else {
      setSelectedIds(prev => {
        const next = new Set(prev);
        pageIds.forEach(id => next.add(id));
        return next;
      });
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.size === 0) return;
    setDeleteConfirmOpen(true);
  };

  const confirmBulkDelete = () => {
    onDeleteLeads?.(Array.from(selectedIds));
    setSelectedIds(new Set());
    setDeleteConfirmOpen(false);
  };

  const handleBulkAssign = () => {
    if (!assignListId || selectedIds.size === 0) return;
    onAssignToList?.(Array.from(selectedIds), assignListId);
    setAssignOpen(false);
    setAssignListId("");
    setSelectedIds(new Set());
  };

  const handleBulkStatusUpdate = () => {
    if (!bulkStatus || selectedIds.size === 0 || !onUpdateLead) return;
    Array.from(selectedIds).forEach(id => onUpdateLead(id, "status", bulkStatus));
    setBulkStatusOpen(false);
    setBulkStatus("");
    setSelectedIds(new Set());
  };

  const handleAddLead = () => {
    if (!newLead.firstName || !newLead.phone) return;
    onAddLead?.(newLead);
    setNewLead(EMPTY_NEW_LEAD);
    setShowAddRow(false);
  };

  const isCellSelected = (r: number, c: number) => selected?.row === r && selected?.col === c;
  const isCellEditing = (r: number, c: number) => editing?.row === r && editing?.col === c;

  const renderCell = (lead: Lead, rowIdx: number, col: typeof ALL_COLUMNS[number], colIdx: number) => {
    const isSelected = isCellSelected(rowIdx, colIdx);
    const isEdit = isCellEditing(rowIdx, colIdx);
    const field = col.key as keyof Lead;
    const selClass = isSelected && !isEdit ? "ring-2 ring-primary ring-inset" : "";
    const baseClass = `px-3 py-1.5 border-r border-border text-xs cursor-cell select-none relative ${selClass}`;

    if (isEdit) {
      return (
        <td key={col.key} className="px-0 py-0 border-r border-border relative">
          <div className="flex items-center gap-1 ring-2 ring-primary bg-card absolute inset-0 z-10 px-1">
            <input
              ref={inputRef}
              className="flex-1 min-w-0 h-full py-1.5 text-xs outline-none bg-transparent"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { commitEdit(); e.preventDefault(); }
                if (e.key === "Escape") { cancelEdit(); e.preventDefault(); }
              }}
            />
            <Button size="sm" className="h-5 px-1.5 text-[10px]" onClick={commitEdit}>Save</Button>
            <Button variant="ghost" size="sm" className="h-5 px-1 text-[10px]" onClick={cancelEdit}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        </td>
      );
    }

    const handleClick = () => { setSelected({ row: rowIdx, col: colIdx }); if (editing) commitEdit(); };
    const handleDoubleClick = () => {
      if (columns[colIdx]?.editable && onUpdateLead) startEditing(rowIdx, colIdx, getCellValue(lead, colIdx));
      else if (colIdx === 0) onLeadClick?.(lead);
    };

    if (col.key === "lists") {
      const listNames = leadListMap?.[lead.id] || [];
      return (
        <td key={col.key} className={`${baseClass}`} onClick={handleClick}>
          {listNames.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {listNames.map(n => (
                <span key={n} className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">{n}</span>
              ))}
            </div>
          ) : <span className="text-muted-foreground/30">—</span>}
        </td>
      );
    }

    if (col.key === "tags") {
      const tags = leadTagMap?.[lead.id] || [];
      return (
        <td key={col.key} className={`${baseClass}`} onClick={handleClick}>
          {onToggleTag && allTags ? (
            <LeadTagPicker
              assignedTags={tags}
              allTags={allTags}
              onToggleTag={(tagId, assigned) => onToggleTag(lead.id, tagId, assigned)}
            />
          ) : tags.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {tags.map(t => (
                <span key={t.id} className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">{t.name}</span>
              ))}
            </div>
          ) : <span className="text-muted-foreground/30">—</span>}
        </td>
      );
    }
    if (col.key === "lastCallIntent") {
      const intent = lead.lastCallIntent;
      const intentColors: Record<string, string> = {
        sales_inquiry: "bg-green-500/10 text-green-600",
        support: "bg-blue-500/10 text-blue-600",
        billing: "bg-yellow-500/10 text-yellow-600",
        wrong_number: "bg-red-500/10 text-red-600",
      };
      return (
        <td key={col.key} className={baseClass} onClick={handleClick}>
          {intent ? (
            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${intentColors[intent] || "bg-muted text-muted-foreground"}`}>
              {intent.replace(/_/g, " ")}
            </span>
          ) : <span className="text-muted-foreground/30">—</span>}
        </td>
      );
    }
    if (col.key === "lastCallSentiment") {
      const s = lead.lastCallSentiment;
      return (
        <td key={col.key} className={baseClass} onClick={handleClick}>
          {s != null ? (
            <span className={`text-xs font-medium ${s >= 70 ? "text-green-600" : s >= 50 ? "text-yellow-600" : "text-red-500"}`}>{s}%</span>
          ) : <span className="text-muted-foreground/30">—</span>}
        </td>
      );
    }
    if (col.key === "lastCallDate") {
      return (
        <td key={col.key} className={`${baseClass} text-muted-foreground`} onClick={handleClick}>
          {lead.lastCallDate ? new Date(lead.lastCallDate).toLocaleDateString() : <span className="text-muted-foreground/30">—</span>}
        </td>
      );
    }
    if (col.key === "aiScore") {
      return (
        <td key={col.key} className={baseClass} onClick={handleClick}>
          {lead.aiScore != null ? (
            <span className={`text-xs font-bold ${lead.aiScore >= 70 ? "text-green-600" : lead.aiScore >= 40 ? "text-yellow-600" : "text-red-500"}`}>{lead.aiScore}</span>
          ) : <span className="text-muted-foreground/30">—</span>}
        </td>
      );
    }
    if (col.key === "aiSummary") {
      return (
        <td key={col.key} className={`${baseClass} text-muted-foreground`} onClick={handleClick} title={lead.aiSummary || ""}>
          {lead.aiSummary ? (
            <span className="line-clamp-2 text-[11px]">{lead.aiSummary}</span>
          ) : <span className="text-muted-foreground/30">—</span>}
        </td>
      );
    }
    if (col.key === "consent") {
      const toggleConsent = () => { onUpdateLead?.(lead.id, "consent", String(!lead.consent)); };
      return (
        <td key={col.key} className={`${baseClass} text-center cursor-pointer`} onClick={handleClick} onDoubleClick={toggleConsent}>
          <ConsentBadge value={lead.consent} />
        </td>
      );
    }
    if (col.key === "status") return <td key={col.key} className={baseClass} onClick={handleClick} onDoubleClick={handleDoubleClick}><StatusBadge status={lead.status} /></td>;
    if (col.key === "firstName") {
      const leadTags = leadTagMap?.[lead.id] || [];
      const hasBooking = leadHasBooking?.[lead.id];
      return (
        <td key={col.key} className={`${baseClass} font-medium`} onClick={handleClick} onDoubleClick={handleDoubleClick}>
          <div className="flex items-center gap-1.5">
            <HoverCard openDelay={400}>
              <HoverCardTrigger asChild>
                <span className="cursor-pointer hover:underline">{lead.firstName}</span>
              </HoverCardTrigger>
              <HoverCardContent className="w-72 p-3" side="right" align="start">
                <div className="space-y-2">
                  <p className="text-sm font-semibold">{lead.firstName} {lead.lastName}</p>
                  <p className="text-xs text-muted-foreground font-mono">{lead.phone}</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusBadge status={lead.status} />
                    {hasBooking && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded-full">
                        <CalendarCheck className="h-3 w-3" /> Booked
                      </span>
                    )}
                    {lead.aiScore != null && (
                      <span className={`text-xs font-bold ${lead.aiScore >= 70 ? "text-green-600" : lead.aiScore >= 40 ? "text-yellow-600" : "text-red-500"}`}>AI: {lead.aiScore}</span>
                    )}
                    {lead.lastCallSentiment != null && (
                      <span className={`text-xs font-medium ${lead.lastCallSentiment >= 70 ? "text-green-600" : lead.lastCallSentiment >= 50 ? "text-yellow-600" : "text-red-500"}`}>Sent: {lead.lastCallSentiment}%</span>
                    )}
                  </div>
                  {lead.lastCallDate && <p className="text-[10px] text-muted-foreground">Last called: {new Date(lead.lastCallDate).toLocaleDateString()}</p>}
                  {lead.aiSummary && <p className="text-[11px] text-muted-foreground line-clamp-3">{lead.aiSummary}</p>}
                  {leadTags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {leadTags.map(t => (
                        <span key={t.id} className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">{t.name}</span>
                      ))}
                    </div>
                  )}
                </div>
              </HoverCardContent>
            </HoverCard>
            {hasBooking && (
              <button
                title="View booking on Calendar"
                className="text-primary hover:text-primary/80 transition-colors"
                onClick={(e) => { e.stopPropagation(); nav("/calendar"); }}
              >
                <CalendarCheck className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </td>
      );
    }
    if (col.key === "phone") return (
      <td key={col.key} className={`${baseClass} font-mono`} onClick={handleClick} onDoubleClick={handleDoubleClick}>
        <div className="flex items-center gap-1.5">
          <span>{lead.phone}</span>
          {enableClickToCall && lead.phone && (
            <button
              title="Click to call"
              className="text-primary hover:text-primary/70 transition-colors shrink-0"
              onClick={(e) => { e.stopPropagation(); handleClickToCall(lead); }}
              disabled={callingLeadId === lead.id}
            >
              {callingLeadId === lead.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Phone className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </td>
    );

    // Note column: use popover textarea instead of inline input
    if (col.key === "note") {
      const noteValue = String(lead.note || "");
      return (
        <td key={col.key} className={`${baseClass} text-muted-foreground`} onClick={handleClick}>
          <Popover
            open={notePopover?.leadId === lead.id}
            onOpenChange={(open) => {
              if (open) setNotePopover({ leadId: lead.id, value: noteValue });
              else {
                if (notePopover && notePopover.value !== noteValue && onUpdateLead) {
                  onUpdateLead(lead.id, "note", notePopover.value);
                }
                setNotePopover(null);
              }
            }}
          >
            <PopoverTrigger asChild>
              <span className="block truncate cursor-pointer" onDoubleClick={() => setNotePopover({ leadId: lead.id, value: noteValue })}>
                {noteValue || <span className="text-muted-foreground/30">—</span>}
              </span>
            </PopoverTrigger>
            <PopoverContent className="w-72 p-3" align="start">
              <div className="space-y-2">
                <p className="text-xs font-medium">Edit Note</p>
                <Textarea
                  ref={textareaRef}
                  rows={4}
                  className="text-xs"
                  value={notePopover?.value || ""}
                  onChange={(e) => setNotePopover(prev => prev ? { ...prev, value: e.target.value } : null)}
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button size="sm" className="h-7 text-xs flex-1" onClick={() => {
                    if (notePopover && onUpdateLead) onUpdateLead(lead.id, "note", notePopover.value);
                    setNotePopover(null);
                  }}>Save</Button>
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setNotePopover(null)}>Cancel</Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </td>
      );
    }

    return (
      <td key={col.key} className={`${baseClass} text-muted-foreground`} onClick={handleClick} onDoubleClick={handleDoubleClick}>
        {String(lead[field] || "") || <span className="text-muted-foreground/30">—</span>}
      </td>
    );
  };

  const hasSelection = selectedIds.size > 0;

  const toggleColumnVisibility = (key: string) => {
    setVisibleColumns(prev => {
      const next = new Set(prev);
      if (next.has(key)) { if (next.size > 1) next.delete(key); } else next.add(key);
      return next;
    });
  };

  const SortIcon = ({ colKey }: { colKey: string }) => {
    if (!SORTABLE_KEYS.has(colKey)) return null;
    if (sortKey === colKey) {
      return sortDir === "asc" ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />;
    }
    return <ArrowUpDown className="h-3 w-3 text-muted-foreground/40" />;
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Top toolbar with manage fields + pagination */}
      <div className="flex items-center gap-3 px-4 py-1.5 bg-card border-b border-border shrink-0">
        <ManageFieldsDialog columns={ALL_COLUMNS} visible={visibleColumns} onChange={setVisibleColumns} columnOrder={columnOrder} onColumnOrderChange={setColumnOrder} />
        <Badge variant="outline" className="text-xs font-medium bg-primary/5 text-primary border-primary/20">
          contacts
        </Badge>
        <span className="text-xs text-muted-foreground">
          {leads.length.toLocaleString()} total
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
      {/* Bulk actions bar */}
      {hasSelection && (
        <div className="flex items-center gap-3 px-4 py-2 bg-primary/5 border-b border-primary/20 text-sm">
          <span className="font-medium text-primary">{selectedIds.size} selected</span>
          {onUpdateLead && (
            <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => setBulkStatusOpen(true)}>
              <RefreshCw className="h-3.5 w-3.5" /> Change Status
            </Button>
          )}
          {onAssignToList && availableLists && availableLists.length > 0 && (
            <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => setAssignOpen(true)}>
              <Users className="h-3.5 w-3.5" /> Add to List
            </Button>
          )}
          {onBulkAssignTag && allTags && allTags.length > 0 && (
            <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => setBulkTagOpen(true)}>
              <Tag className="h-3.5 w-3.5" /> Assign Tag
            </Button>
          )}
          {selectedIds.size >= 2 && (
            <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => setMergeOpen(true)}>
              <GitMerge className="h-3.5 w-3.5" /> Merge
            </Button>
          )}
          {onDeleteLeads && (
            <Button variant="destructive" size="sm" className="h-7 gap-1 text-xs" onClick={handleBulkDelete}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          )}
          <Button variant="ghost" size="sm" className="h-7 text-xs ml-auto" onClick={() => setSelectedIds(new Set())}>
            Clear selection
          </Button>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-accent/50">
              <th className="w-10 px-3 py-2 border-b border-r border-border sticky top-0 bg-accent/50 z-20">
                <Checkbox
                  checked={pagedLeads.length > 0 && pagedLeads.every(l => selectedIds.has(l.id))}
                  onCheckedChange={toggleAll}
                  className="h-3.5 w-3.5"
                />
              </th>
              <th className="w-8 px-2 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border sticky top-0 bg-accent/50 z-20">#</th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`${col.width} px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border last:border-r-0 sticky top-0 bg-accent/50 z-20 ${SORTABLE_KEYS.has(col.key) ? "cursor-pointer hover:text-foreground select-none" : ""}`}
                  onClick={() => toggleSort(col.key)}
                >
                  <span className="flex items-center gap-1">
                    {col.label}
                    <SortIcon colKey={col.key} />
                  </span>
                </th>
              ))}
              {onViewTranscript && <th className="w-10 px-3 py-2 border-b sticky top-0 bg-accent/50 z-20" />}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={`skel-${i}`} className="border-b border-border">
                  <td className="px-3 py-2 border-r border-border"><Skeleton className="h-3.5 w-3.5" /></td>
                  <td className="px-2 py-2 border-r border-border"><Skeleton className="h-3 w-5" /></td>
                  {columns.map(col => (
                    <td key={col.key} className="px-3 py-2 border-r border-border"><Skeleton className="h-3 w-full" /></td>
                  ))}
                  {onViewTranscript && <td className="px-3 py-2"><Skeleton className="h-4 w-4" /></td>}
                </tr>
              ))
            ) : (
              <>
                {pagedLeads.map((lead, rowIdx) => {
                  const globalIdx = page * PAGE_SIZE + rowIdx;
                  return (
                    <tr
                      key={lead.id}
                      className={`border-b border-border transition-colors ${
                        lead.id === currentCallId ? "bg-primary/5"
                        : selectedIds.has(lead.id) ? "bg-primary/[0.04]"
                        : selected?.row === rowIdx ? "bg-primary/[0.02]"
                        : "hover:bg-accent/30"
                      }`}
                    >
                      <td className="px-3 py-1.5 border-r border-border">
                        <Checkbox
                          checked={selectedIds.has(lead.id)}
                          onCheckedChange={() => toggleSelect(lead.id)}
                          className="h-3.5 w-3.5"
                        />
                      </td>
                      <td
                        className="px-2 py-1.5 border-r border-border text-xs text-muted-foreground font-mono cursor-pointer"
                        onClick={() => onLeadClick?.(lead)}
                      >
                        {globalIdx + 1}
                      </td>
                      {columns.map((col, colIdx) => renderCell(lead, rowIdx, col, colIdx))}
                      {onViewTranscript && (
                        <td className="px-3 py-1.5 text-center">
                          {lead.status === "Called" && (
                            <button onClick={() => onViewTranscript(lead)} className="text-primary hover:text-primary/70 transition-colors" title="View transcript">
                              <FileText className="h-4 w-4" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}

                {showAddRow && (
                  <tr className="border-b border-border bg-primary/[0.02]">
                    <td className="px-3 py-1.5 border-r border-border" />
                    <td className="px-2 py-1.5 border-r border-border text-xs text-primary font-mono">+</td>
                    <td className="px-1 py-1 border-r border-border">
                      <Input className="h-7 text-xs" placeholder="First name *" value={newLead.firstName} onChange={(e) => setNewLead(p => ({ ...p, firstName: e.target.value }))} autoFocus />
                    </td>
                    <td className="px-1 py-1 border-r border-border">
                      <Input className="h-7 text-xs" placeholder="Last name" value={newLead.lastName} onChange={(e) => setNewLead(p => ({ ...p, lastName: e.target.value }))} />
                    </td>
                    <td className="px-1 py-1 border-r border-border">
                      <Input className="h-7 text-xs" placeholder="Phone *" value={newLead.phone} onChange={(e) => setNewLead(p => ({ ...p, phone: e.target.value }))} />
                    </td>
                    <td className="px-1 py-1 border-r border-border">
                      <Input className="h-7 text-xs" placeholder="Reason" value={newLead.reason} onChange={(e) => setNewLead(p => ({ ...p, reason: e.target.value }))} />
                    </td>
                    <td className="px-3 py-1.5 border-r border-border text-center"><ConsentBadge value={true} /></td>
                    <td className="px-3 py-1.5 border-r border-border"><StatusBadge status="Waiting to be called" /></td>
                    <td className="px-3 py-1.5 border-r border-border" />
                    <td colSpan={5} className="px-3 py-1.5 border-r border-border">
                      <div className="flex gap-2 items-center">
                        <Button size="sm" className="h-7 text-xs gap-1" onClick={handleAddLead} disabled={!newLead.firstName || !newLead.phone}>
                          <Plus className="h-3 w-3" /> Add
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setShowAddRow(false); setNewLead(EMPTY_NEW_LEAD); }}>
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )}

                {leads.length === 0 && !showAddRow && (
                  <tr>
                    <td colSpan={columns.length + 3} className="px-4 py-12 text-center text-muted-foreground">
                      No contacts found. Import a CSV or add one manually.
                    </td>
                  </tr>
                )}
              </>
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom bar */}
      <div className="flex items-center gap-3 px-4 py-2 bg-card border-t border-border">
        <button
          className="text-muted-foreground hover:text-primary text-lg leading-none transition-colors"
          onClick={() => setShowAddRow(true)}
          title="Add contact"
        >
          +
        </button>
        <span className="text-xs text-muted-foreground ml-auto">
          {selected ? `${columns[selected.col]?.label || ""} · Row ${selected.row + 1}` : ""}
        </span>
      </div>

      {/* Assign to List dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add {selectedIds.size} leads to a list</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <Select value={assignListId} onValueChange={setAssignListId}>
              <SelectTrigger><SelectValue placeholder="Select a list" /></SelectTrigger>
              <SelectContent>
                {(availableLists || []).map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {(!availableLists || availableLists.length === 0) && <p className="text-xs text-muted-foreground">No lists yet. Create one on the Lists page first.</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={handleBulkAssign} disabled={!assignListId}>Add to List</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk assign tag dialog */}
      <Dialog open={bulkTagOpen} onOpenChange={setBulkTagOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Assign tag to {selectedIds.size} leads</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <Select value={bulkTagId} onValueChange={setBulkTagId}>
              <SelectTrigger><SelectValue placeholder="Select a tag" /></SelectTrigger>
              <SelectContent>
                {(allTags || []).map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkTagOpen(false)}>Cancel</Button>
            <Button onClick={() => {
              if (bulkTagId && onBulkAssignTag) {
                onBulkAssignTag(Array.from(selectedIds), bulkTagId);
                setBulkTagOpen(false);
                setBulkTagId("");
                setSelectedIds(new Set());
              }
            }} disabled={!bulkTagId}>Assign Tag</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk status update dialog */}
      <Dialog open={bulkStatusOpen} onOpenChange={setBulkStatusOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Change status for {selectedIds.size} contacts</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <Select value={bulkStatus} onValueChange={setBulkStatus}>
              <SelectTrigger><SelectValue placeholder="Select new status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="New">New</SelectItem>
                <SelectItem value="Waiting">Waiting</SelectItem>
                <SelectItem value="Called">Called</SelectItem>
                <SelectItem value="Contacted">Contacted</SelectItem>
                <SelectItem value="Interested">Interested</SelectItem>
                <SelectItem value="Booked">Booked</SelectItem>
                <SelectItem value="Enrolled">Enrolled</SelectItem>
                <SelectItem value="Not Interested">Not Interested</SelectItem>
                <SelectItem value="Voicemail">Voicemail</SelectItem>
                <SelectItem value="Failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkStatusOpen(false)}>Cancel</Button>
            <Button onClick={handleBulkStatusUpdate} disabled={!bulkStatus}>Update Status</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk delete confirmation */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedIds.size} contacts?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the selected contacts and all associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmBulkDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Lead merge dialog */}
      {mergeOpen && (
        <LeadMergeDialog
          open={mergeOpen}
          onOpenChange={setMergeOpen}
          leads={leads.filter((l) => selectedIds.has(l.id))}
          onMerged={() => {
            setSelectedIds(new Set());
            // Trigger a refresh - parent should re-fetch
            window.location.reload();
          }}
        />
      )}
    </div>
  );
};

export default LeadsTable;
