import { useState, useRef, useCallback, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { FileText } from "lucide-react";

export interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  reason: string;
  consent: boolean;
  status: string;
  reached: string;
  interested: string;
  timePreference: string;
  followUp: string;
  note: string;
}

interface LeadsTableProps {
  leads: Lead[];
  currentCallId?: string | null;
  onUpdateLead?: (id: string, field: keyof Lead, value: string) => void;
  onViewTranscript?: (lead: Lead) => void;
  onLeadClick?: (lead: Lead) => void;
}

const StatusBadge = ({ status }: { status: string }) => {
  const variants: Record<string, string> = {
    "Waiting to be called": "bg-[hsl(var(--status-waiting))]/10 text-[hsl(var(--status-waiting))] border-[hsl(var(--status-waiting))]/20",
    "Calling...": "bg-primary/10 text-primary border-primary/20 animate-pulse",
    "Called": "bg-[hsl(var(--status-success))]/10 text-[hsl(var(--status-success))] border-[hsl(var(--status-success))]/20",
    "Failed": "bg-[hsl(var(--status-failed))]/10 text-[hsl(var(--status-failed))] border-[hsl(var(--status-failed))]/20",
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${variants[status] || variants["Waiting to be called"]}`}>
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

const columns = [
  { key: "id", label: "", width: "w-10", editable: false },
  { key: "firstName", label: "First Name", width: "w-28", editable: false },
  { key: "lastName", label: "Last Name", width: "w-28", editable: false },
  { key: "phone", label: "Phone Number", width: "w-32", editable: false },
  { key: "reason", label: "Reason", width: "w-48", editable: false },
  { key: "consent", label: "Consent", width: "w-20", editable: false },
  { key: "status", label: "Status", width: "w-40", editable: false },
  { key: "reached", label: "Reached?", width: "w-24", editable: true },
  { key: "interested", label: "Interested?", width: "w-24", editable: true },
  { key: "timePreference", label: "Time Preference", width: "w-32", editable: true },
  { key: "followUp", label: "Follow Up", width: "w-28", editable: true },
  { key: "note", label: "Note", width: "w-48", editable: true },
];

const LeadsTable = ({ leads, currentCallId, onUpdateLead, onViewTranscript, onLeadClick }: LeadsTableProps) => {
  const [selected, setSelected] = useState<CellAddress | null>(null);
  const [editing, setEditing] = useState<CellAddress | null>(null);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  const isEditable = (col: number) => columns[col]?.editable && !!onUpdateLead;

  const startEditing = useCallback((row: number, col: number, currentValue: string) => {
    if (!isEditable(col)) return;
    setEditing({ row, col });
    setDraft(currentValue);
  }, [onUpdateLead]);

  const commitEdit = useCallback(() => {
    if (!editing) return;
    const lead = leads[editing.row];
    const field = columns[editing.col].key as keyof Lead;
    const currentValue = String(lead[field] || "");
    if (draft !== currentValue && onUpdateLead) {
      onUpdateLead(lead.id, field, draft);
    }
    setEditing(null);
  }, [editing, draft, leads, onUpdateLead]);

  const cancelEdit = useCallback(() => {
    setEditing(null);
  }, []);

  const getCellValue = (lead: Lead, col: number): string => {
    const field = columns[col].key as keyof Lead;
    return String(lead[field] || "");
  };

  const moveSelection = useCallback((dRow: number, dCol: number) => {
    setSelected(prev => {
      if (!prev) return { row: 0, col: 1 };
      const newRow = Math.max(0, Math.min(leads.length - 1, prev.row + dRow));
      const newCol = Math.max(1, Math.min(columns.length - 1, prev.col + dCol));
      return { row: newRow, col: newCol };
    });
  }, [leads.length]);

  // Focus input when editing starts
  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [editing]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // If editing, only handle escape/enter/tab
      if (editing) {
        if (e.key === "Escape") { cancelEdit(); e.preventDefault(); }
        if (e.key === "Enter") { commitEdit(); moveSelection(1, 0); e.preventDefault(); }
        if (e.key === "Tab") {
          e.preventDefault();
          commitEdit();
          moveSelection(0, e.shiftKey ? -1 : 1);
        }
        return;
      }

      if (!selected) return;

      switch (e.key) {
        case "ArrowUp": moveSelection(-1, 0); e.preventDefault(); break;
        case "ArrowDown": moveSelection(1, 0); e.preventDefault(); break;
        case "ArrowLeft": moveSelection(0, -1); e.preventDefault(); break;
        case "ArrowRight": moveSelection(0, 1); e.preventDefault(); break;
        case "Tab":
          e.preventDefault();
          moveSelection(0, e.shiftKey ? -1 : 1);
          break;
        case "Enter":
          if (isEditable(selected.col)) {
            startEditing(selected.row, selected.col, getCellValue(leads[selected.row], selected.col));
          }
          e.preventDefault();
          break;
        case "Escape":
          setSelected(null);
          e.preventDefault();
          break;
        case "F2":
          if (isEditable(selected.col)) {
            startEditing(selected.row, selected.col, getCellValue(leads[selected.row], selected.col));
          }
          e.preventDefault();
          break;
        case "Delete":
        case "Backspace":
          if (isEditable(selected.col)) {
            startEditing(selected.row, selected.col, "");
          }
          e.preventDefault();
          break;
        default:
          // Start typing to edit (single printable char)
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && isEditable(selected.col)) {
            startEditing(selected.row, selected.col, "");
            setDraft(e.key);
            e.preventDefault();
          }
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selected, editing, leads, moveSelection, startEditing, commitEdit, cancelEdit]);

  const isCellSelected = (row: number, col: number) =>
    selected?.row === row && selected?.col === col;

  const isCellEditing = (row: number, col: number) =>
    editing?.row === row && editing?.col === col;

  const isRowSelected = (row: number) => selected?.row === row;

  const renderCell = (lead: Lead, rowIdx: number, col: typeof columns[number], colIdx: number) => {
    const isSelected = isCellSelected(rowIdx, colIdx);
    const isEdit = isCellEditing(rowIdx, colIdx);
    const field = col.key as keyof Lead;

    // Selection outline (Google Sheets blue border)
    const selectionClass = isSelected && !isEdit
      ? "ring-2 ring-primary ring-inset"
      : "";

    const baseClass = `px-3 py-1.5 border-r border-border text-xs cursor-cell select-none relative ${selectionClass}`;

    if (isEdit) {
      return (
        <td key={col.key} className="px-0 py-0 border-r border-border relative">
          <input
            ref={inputRef}
            className="w-full h-full px-3 py-1.5 text-xs outline-none bg-card ring-2 ring-primary absolute inset-0 z-10"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitEdit}
          />
        </td>
      );
    }

    const handleClick = () => {
      setSelected({ row: rowIdx, col: colIdx });
      if (editing) commitEdit();
    };

    const handleDoubleClick = () => {
      if (isEditable(colIdx)) {
        startEditing(rowIdx, colIdx, getCellValue(lead, colIdx));
      } else if (colIdx <= 1) {
        onLeadClick?.(lead);
      }
    };

    // Special renders
    if (col.key === "id") {
      return (
        <td key={col.key} className={`${baseClass} text-muted-foreground font-mono`} onClick={handleClick} onDoubleClick={() => onLeadClick?.(lead)}>
          {rowIdx + 1}
        </td>
      );
    }
    if (col.key === "consent") {
      return (
        <td key={col.key} className={`${baseClass} text-center`} onClick={handleClick}>
          <ConsentBadge value={lead.consent} />
        </td>
      );
    }
    if (col.key === "status") {
      return (
        <td key={col.key} className={`${baseClass}`} onClick={handleClick}>
          <StatusBadge status={lead.status} />
        </td>
      );
    }
    if (col.key === "firstName") {
      return (
        <td key={col.key} className={`${baseClass} font-medium`} onClick={handleClick} onDoubleClick={handleDoubleClick}>
          {lead.firstName}
        </td>
      );
    }
    if (col.key === "phone") {
      return (
        <td key={col.key} className={`${baseClass} font-mono`} onClick={handleClick}>
          {lead.phone}
        </td>
      );
    }

    return (
      <td key={col.key} className={`${baseClass} text-muted-foreground`} onClick={handleClick} onDoubleClick={handleDoubleClick}>
        {String(lead[field] || "") || <span className="text-muted-foreground/30">—</span>}
      </td>
    );
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden" ref={tableRef}>
      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-accent/50">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`${col.width} px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border last:border-r-0 sticky top-0 bg-accent/50 z-20`}
                >
                  {col.label}
                </th>
              ))}
              {onViewTranscript && (
                <th className="w-10 px-3 py-2 text-center text-xs uppercase tracking-wider text-muted-foreground border-b sticky top-0 bg-accent/50 z-20" />
              )}
            </tr>
          </thead>
          <tbody>
            {leads.map((lead, rowIdx) => (
              <tr
                key={lead.id}
                className={`border-b border-border transition-colors ${
                  lead.id === currentCallId
                    ? "bg-primary/5"
                    : isRowSelected(rowIdx)
                    ? "bg-primary/[0.02]"
                    : "hover:bg-accent/30"
                }`}
              >
                {columns.map((col, colIdx) => renderCell(lead, rowIdx, col, colIdx))}
                {onViewTranscript && (
                  <td className="px-3 py-1.5 text-center">
                    {lead.status === "Called" && (
                      <button
                        onClick={() => onViewTranscript(lead)}
                        className="text-primary hover:text-primary/70 transition-colors"
                        title="View transcript"
                      >
                        <FileText className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {leads.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-muted-foreground">
                  No leads found. Import a CSV or adjust your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom bar */}
      <div className="flex items-center gap-3 px-4 py-2 bg-card border-t border-border">
        <button className="text-muted-foreground hover:text-foreground text-lg leading-none">+</button>
        <Badge variant="outline" className="text-xs font-medium bg-primary/5 text-primary border-primary/20">
          leads
        </Badge>
        <span className="text-xs text-muted-foreground ml-auto">
          {selected ? `${columns[selected.col]?.label || ""} · Row ${selected.row + 1}` : `${leads.length} leads`}
        </span>
      </div>
    </div>
  );
};

export default LeadsTable;
