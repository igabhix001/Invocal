import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Phone, PhoneOff, Activity, Clock, Users } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

const LiveTimer = ({ startedAt }: { startedAt: string }) => {
  const [elapsed, setElapsed] = useState("");

  useEffect(() => {
    const update = () => {
      const diff = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
      const mins = Math.floor(diff / 60);
      const secs = diff % 60;
      setElapsed(`${mins}:${secs.toString().padStart(2, "0")}`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  return <span className="font-mono text-sm">{elapsed}</span>;
};

const statusColor: Record<string, string> = {
  "in-progress": "bg-green-500/10 text-green-600 border-green-500/20",
  ringing: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  initiated: "bg-blue-500/10 text-blue-600 border-blue-500/20",
};

const ActiveCalls = () => {
  const queryClient = useQueryClient();

  const { data: activeCalls, isLoading } = useQuery({
    queryKey: ["active-calls"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("active_calls")
        .select("*, leads:lead_id(first_name, last_name, phone)")
        .order("started_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 5000, // Poll every 5s as backup
  });

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel("active-calls-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "active_calls" }, () => {
        queryClient.invalidateQueries({ queryKey: ["active-calls"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  const calls = activeCalls || [];
  const inProgress = calls.filter((c) => c.status === "in-progress").length;

  return (
    <DashboardLayout title="Active Calls" subtitle="Real-time call monitoring">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">Active Calls</p>
              </div>
              <p className="text-2xl font-bold">{calls.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <Activity className="h-4 w-4 text-green-500" />
                <p className="text-xs text-muted-foreground">In Progress</p>
              </div>
              <p className="text-2xl font-bold text-green-600">{inProgress}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <Users className="h-4 w-4 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">Ringing</p>
              </div>
              <p className="text-2xl font-bold">{calls.length - inProgress}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              Live Calls
            </CardTitle>
          </CardHeader>
          <CardContent>
            {calls.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contact</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Started</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {calls.map((call: any) => {
                    const lead = call.leads as any;
                    return (
                      <TableRow key={call.id}>
                        <TableCell className="font-medium">
                          {lead ? `${lead.first_name} ${lead.last_name || ""}` : "Unknown"}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {call.phone_number || lead?.phone || "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={statusColor[call.status] || ""}>
                            {call.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <LiveTimer startedAt={call.started_at} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(call.started_at), { addSuffix: true })}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-12">
                <PhoneOff className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No active calls right now</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Calls will appear here in real-time when the dialer is running
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ActiveCalls;
