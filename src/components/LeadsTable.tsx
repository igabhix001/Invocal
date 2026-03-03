import { Badge } from "@/components/ui/badge";

export interface Lead {
  id: number;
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
  currentCallId?: number | null;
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

const LeadsTable = ({ leads, currentCallId }: LeadsTableProps) => {
  return (
    <div className="flex-1 overflow-auto">
      {/* Spreadsheet header bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-card border-b border-border">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">call-list.sheet</span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-accent/50">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`${col.width} px-3 py-2.5 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border last:border-r-0 sticky top-0 bg-accent/50`}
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
                <td className="px-3 py-2 text-muted-foreground text-xs border-r border-border font-mono">
                  {idx + 2}
                </td>
                <td className="px-3 py-2 border-r border-border font-medium">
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
                  {lead.reached}
                </td>
                <td className="px-3 py-2 border-r border-border text-xs text-muted-foreground">
                  {lead.interested}
                </td>
                <td className="px-3 py-2 border-r border-border text-xs text-muted-foreground">
                  {lead.timePreference}
                </td>
                <td className="px-3 py-2 border-r border-border text-xs text-muted-foreground">
                  {lead.followUp}
                </td>
                <td className="px-3 py-2 text-xs text-muted-foreground">
                  {lead.note}
                </td>
              </tr>
            ))}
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
      </div>
    </div>
  );
};

export default LeadsTable;
