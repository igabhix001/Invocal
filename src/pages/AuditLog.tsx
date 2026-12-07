import { useState, useMemo } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, ScrollText } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

const levelColor: Record<string, string> = {
  info: "bg-primary/10 text-primary",
  warn: "bg-yellow-500/10 text-yellow-600",
  error: "bg-red-500/10 text-red-600",
};

interface UnifiedAuditEvent {
  id: string;
  created_at: string;
  actor: string;
  action: string;
  target: string;
  level: string;
  details: string;
}

const AuditLog = () => {
  const [searchQuery, setSearchQuery] = useState("");

  const { data: logs = [] } = useQuery({
    queryKey: ["audit-logs-unified"],
    queryFn: async () => {
      const [auditRes, adminTrailRes] = await Promise.all([
        supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
        supabase.from("admin_audit_trail").select("*").order("created_at", { ascending: false }).limit(100),
      ]);

      const appEvents: UnifiedAuditEvent[] = (auditRes.data || []).map((l) => ({
        id: `app_${l.id}`,
        created_at: l.created_at,
        actor: l.user_name || "System",
        action: l.action,
        target: l.target || "—",
        level: l.level || "info",
        details: "",
      }));

      const adminEvents: UnifiedAuditEvent[] = (adminTrailRes.data || []).map((l) => ({
        id: `admin_${l.id}`,
        created_at: l.created_at,
        actor: l.actor_role,
        action: l.action.toUpperCase(),
        target: `${l.target_type} (${l.target_id.slice(0, 8)}…)`,
        level: l.action === "soft_delete" || l.action === "hard_delete" ? "error" : l.action === "suspend" ? "warn" : "info",
        details: l.reason,
      }));

      return [...adminEvents, ...appEvents].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    },
  });

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.actor.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q)
    );
  }, [logs, searchQuery]);

  const warnings = logs.filter((l) => l.level === "warn").length;
  const errors = logs.filter((l) => l.level === "error").length;

  return (
    <DashboardLayout title="Audit Log" subtitle="Platform & activity audit history">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { l: "Total Events", v: String(logs.length) },
            { l: "Warnings", v: String(warnings) },
            { l: "Errors / Deletions", v: String(errors) },
          ].map((s) => (
            <Card key={s.l}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <ScrollText className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{s.l}</p>
                  <p className="text-xl font-bold font-display">{s.v}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="relative w-full max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search audit log..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-9"
          />
        </div>

        <Card>
          <CardContent className="p-0">
            {filteredLogs.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Reason / Details</TableHead>
                    <TableHead>Level</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                        {formatDistanceToNow(new Date(l.created_at), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="font-medium text-sm">{l.actor}</TableCell>
                      <TableCell className="text-sm font-mono">{l.action}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">{l.target}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{l.details || "—"}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={`text-xs ${levelColor[l.level] || ""}`}>
                          {l.level}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">No audit log entries</p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AuditLog;
