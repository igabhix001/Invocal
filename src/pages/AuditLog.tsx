import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, ScrollText } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

const levelColor: Record<string, string> = {
  info: "bg-primary/10 text-primary", warn: "bg-yellow-500/10 text-yellow-600", error: "bg-red-500/10 text-red-600",
};

const AuditLog = () => {
  const { data: logs } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });

  const allLogs = logs || [];
  const warnings = allLogs.filter(l => l.level === "warn").length;
  const errors = allLogs.filter(l => l.level === "error").length;

  return (
    <DashboardLayout title="Audit Log" subtitle="Activity and change history">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Total Events", v: String(allLogs.length) }, { l: "Warnings", v: String(warnings) }, { l: "Errors", v: String(errors) }].map(s => (
            <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center"><ScrollText className="h-5 w-5 text-primary" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-xl font-bold font-display">{s.v}</p></div></CardContent></Card>
          ))}
        </div>
        <div className="relative w-full max-w-sm"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search audit log..." className="pl-8 h-9" /></div>
        <Card>
          <CardContent className="p-0">
            {allLogs.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Time</TableHead><TableHead>User</TableHead><TableHead>Action</TableHead><TableHead>Target</TableHead><TableHead>Level</TableHead></TableRow></TableHeader>
                <TableBody>
                  {allLogs.map(l => (
                    <TableRow key={l.id}>
                      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">{formatDistanceToNow(new Date(l.created_at), { addSuffix: true })}</TableCell>
                      <TableCell className="font-medium text-sm">{l.user_name || "System"}</TableCell>
                      <TableCell className="text-sm">{l.action}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">{l.target || "—"}</TableCell>
                      <TableCell><Badge variant="secondary" className={`text-xs ${levelColor[l.level || "info"]}`}>{l.level}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No audit log entries</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AuditLog;
