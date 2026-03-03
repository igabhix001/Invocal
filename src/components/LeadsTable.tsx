import { useState } from "react";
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

interface EditableCellProps {
  value: string;
  onSave: (value: string) => void;
  className?: string;
}

const EditableCell = ({ value, onSave, className = "" }: EditableCellProps) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (editing) {
    return (
      <input
        autoFocus
        className={`w-full bg-card border border-primary/40 rounded px-1.5 py-0.5 outline-none text-xs ring-2 ring-primary/20 ${className}`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setEditing(false);
          if (draft !== value) onSave(draft);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            setEditing(false);
            if (draft !== value) onSave(draft);
          }
          if (e.key === "Escape") {
            setEditing(false);
            setDraft(value);
          }
        }}
      />
    );
  }

  return (
    <span
      className={`cursor-pointer hover:bg-primary/10 rounded px-1.5 py-0.5 -mx-1 min-h-[1.25rem] inline-block min-w-[2rem] transition-colors ${className}`}
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      title="Click to edit"
    >
      {value || <span className="text-muted-foreground/40">—</span>}
    </span>
  );
};

const columns = [
  { key: "id", label: "", width: "w-10" },
  { key: "firstName", label: "First Name", width: "w-28" },
  { key: "lastName", label: "Last Name", width: "w-28" },
  { key: "phone", label: "Phone Number", width: "w-32" },
  { key: "reason", label: "Reason", width: "w-48" },
  { key: "consent", label: "Consent", width: "w-20" },
  { key: "status", label: "Status", width: "w-40" },
  { key: "reached", label: "Reached?", width: "w-24" },
  { key: "interested", label: "Interested?", width: "w-24" },
  { key: "timePreference", label: "Time Preference", width: "w-32" },
  { key: "followUp", label: "Follow Up", width: "w-28" },
  { key: "note", label: "Note", width: "w-48" },
];

const EDITABLE_FIELDS: (keyof Lead)[] = ["note", "followUp", "timePreference", "reached", "interested"];

const LeadsTable = ({ leads, currentCallId, onUpdateLead, onViewTranscript, onLeadClick }: LeadsTableProps) => {
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-accent/50">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`${col.width} px-3 py-2.5 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border last:border-r-0 sticky top-0 bg-accent/50 z-10`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {leads.map((lead, idx) => (
              <tr
                key={lead.id}
                className={`border-b border-border transition-colors ${lead.id === currentCallId ? "bg-primary/5 ring-1 ring-inset ring-primary/20" : "hover:bg-accent/30"}`}
              >
                <td
                  className="px-3 py-2 text-muted-foreground text-xs border-r border-border font-mono cursor-pointer"
                  onClick={() => onLeadClick?.(lead)}
                >
                  {idx + 2}
                </td>
                <td
                  className="px-3 py-2 border-r border-border font-medium cursor-pointer hover:text-primary transition-colors"
                  onClick={() => onLeadClick?.(lead)}
                >
                  {lead.firstName}
                </td>
                <td className="px-3 py-2 border-r border-border">
                  {lead.lastName}
                </td>
                <td className="px-3 py-2 border-r border-border font-mono text-xs">
                  {lead.phone}
                </td>
                <td className="px-3 py-2 border-r border-border text-xs">
                  {lead.reason}
                </td>
                <td className="px-3 py-2 border-r border-border text-center">
                  <ConsentBadge value={lead.consent} />
                </td>
                <td className="px-3 py-2 border-r border-border">
                  <StatusBadge status={lead.status} />
                </td>
                <td className="px-3 py-2 border-r border-border text-xs text-muted-foreground">
                  {EDITABLE_FIELDS.includes("reached") && onUpdateLead ? (
                    <EditableCell value={lead.reached} onSave={(v) => onUpdateLead(lead.id, "reached", v)} />
                  ) : lead.reached}
                </td>
                <td className="px-3 py-2 border-r border-border text-xs text-muted-foreground">
                  {EDITABLE_FIELDS.includes("interested") && onUpdateLead ? (
                    <EditableCell value={lead.interested} onSave={(v) => onUpdateLead(lead.id, "interested", v)} />
                  ) : lead.interested}
                </td>
                <td className="px-3 py-2 border-r border-border text-xs text-muted-foreground">
                  {onUpdateLead ? (
                    <EditableCell value={lead.timePreference} onSave={(v) => onUpdateLead(lead.id, "timePreference", v)} />
                  ) : lead.timePreference}
                </td>
                <td className="px-3 py-2 border-r border-border text-xs text-muted-foreground">
                  {onUpdateLead ? (
                    <EditableCell value={lead.followUp} onSave={(v) => onUpdateLead(lead.id, "followUp", v)} />
                  ) : lead.followUp}
                </td>
                <td className="px-3 py-2 border-r border-border text-xs text-muted-foreground">
                  {onUpdateLead ? (
                    <EditableCell value={lead.note} onSave={(v) => onUpdateLead(lead.id, "note", v)} />
                  ) : lead.note}
                </td>
                {onViewTranscript && (
                  <td className="px-3 py-2 text-center">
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
        <button className="text-muted-foreground hover:text-foreground text-lg leading-none">≡</button>
        <Badge variant="outline" className="text-xs font-medium bg-primary/5 text-primary border-primary/20">
          leads
        </Badge>
        <span className="text-xs text-muted-foreground ml-auto">{leads.length} leads</span>
      </div>
    </div>
  );
};

export default LeadsTable;
