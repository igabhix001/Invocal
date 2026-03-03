import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, ScrollText } from "lucide-react";

const logs = [
  { time: "2 min ago", user: "Alex Morgan", action: "Updated lead", target: "John Smith", ip: "192.168.1.10", level: "info" },
  { time: "8 min ago", user: "System", action: "AI call completed", target: "Sarah Connor", ip: "—", level: "info" },
  { time: "15 min ago", user: "Alex Morgan", action: "Created campaign", target: "Q2 Outreach", ip: "192.168.1.10", level: "info" },
  { time: "22 min ago", user: "Jordan Lee", action: "Exported leads", target: "245 records", ip: "192.168.1.15", level: "warn" },
  { time: "35 min ago", user: "System", action: "Failed login attempt", target: "unknown@email.com", ip: "45.33.22.11", level: "error" },
  { time: "1 hr ago", user: "Taylor Kim", action: "Updated script", target: "Sales Qualifier", ip: "192.168.1.22", level: "info" },
  { time: "1.5 hrs ago", user: "Alex Morgan", action: "Added team member", target: "Riley Brown", ip: "192.168.1.10", level: "info" },
  { time: "2 hrs ago", user: "System", action: "Backup completed", target: "Full database", ip: "—", level: "info" },
  { time: "3 hrs ago", user: "Sam Chen", action: "Deleted lead", target: "Inactive record #412", ip: "192.168.1.18", level: "warn" },
  { time: "4 hrs ago", user: "System", action: "API rate limit hit", target: "Twilio SMS", ip: "—", level: "error" },
];

const levelColor: Record<string, string> = {
  info: "bg-primary/10 text-primary", warn: "bg-yellow-500/10 text-yellow-600", error: "bg-red-500/10 text-red-600",
};

const AuditLog = () => (
  <DashboardLayout title="Audit Log" subtitle="Activity and change history">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[{ l: "Events Today", v: "247" }, { l: "Warnings", v: "12" }, { l: "Errors", v: "3" }].map(s => (
          <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center"><ScrollText className="h-5 w-5 text-primary" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-xl font-bold font-display">{s.v}</p></div></CardContent></Card>
        ))}
      </div>
      <div className="relative w-full max-w-sm"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search audit log..." className="pl-8 h-9" /></div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Time</TableHead><TableHead>User</TableHead><TableHead>Action</TableHead><TableHead>Target</TableHead><TableHead>IP</TableHead><TableHead>Level</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {logs.map((l, i) => (
                <TableRow key={i}>
                  <TableCell className="text-muted-foreground text-xs whitespace-nowrap">{l.time}</TableCell>
                  <TableCell className="font-medium text-sm">{l.user}</TableCell>
                  <TableCell className="text-sm">{l.action}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{l.target}</TableCell>
                  <TableCell className="text-muted-foreground font-mono text-xs">{l.ip}</TableCell>
                  <TableCell><Badge variant="secondary" className={`text-xs ${levelColor[l.level]}`}>{l.level}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default AuditLog;
