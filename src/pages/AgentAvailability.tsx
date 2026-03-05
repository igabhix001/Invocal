import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Wifi, WifiOff, Clock, Users, Coffee, Phone } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

const STATUS_OPTIONS = [
  { value: "online", label: "Online", icon: Wifi, color: "text-green-600 bg-green-500/10" },
  { value: "busy", label: "Busy", icon: Phone, color: "text-yellow-600 bg-yellow-500/10" },
  { value: "away", label: "Away", icon: Coffee, color: "text-orange-600 bg-orange-500/10" },
  { value: "offline", label: "Offline", icon: WifiOff, color: "text-muted-foreground bg-muted" },
];

const AgentAvailability = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [myStatus, setMyStatus] = useState("offline");

  const { data: statuses, isLoading } = useQuery({
    queryKey: ["agent-statuses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_status")
        .select("*, profiles:user_id(full_name, avatar_url)")
        .order("status");
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 10000,
  });

  // Realtime updates
  useEffect(() => {
    const channel = supabase
      .channel("agent-status-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "agent_status" }, () => {
        queryClient.invalidateQueries({ queryKey: ["agent-statuses"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  // Load my status
  useEffect(() => {
    if (!user) return;
    const mine = statuses?.find(s => s.user_id === user.id);
    if (mine) setMyStatus(mine.status);
  }, [statuses, user]);

  const handleStatusChange = async (newStatus: string) => {
    if (!user) return;
    setMyStatus(newStatus);
    try {
      const { data: existing } = await supabase
        .from("agent_status")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (existing) {
        await supabase.from("agent_status").update({
          status: newStatus,
          last_seen_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }).eq("user_id", user.id);
      } else {
        await supabase.from("agent_status").insert({
          user_id: user.id,
          status: newStatus,
        });
      }
      toast.success(`Status set to ${newStatus}`);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  // Heartbeat — keep last_seen_at fresh
  useEffect(() => {
    if (!user || myStatus === "offline") return;
    const heartbeat = setInterval(async () => {
      await supabase.from("agent_status").update({
        last_seen_at: new Date().toISOString(),
      }).eq("user_id", user.id);
    }, 30000);
    return () => clearInterval(heartbeat);
  }, [user, myStatus]);

  const onlineCount = (statuses || []).filter(s => s.status === "online").length;
  const busyCount = (statuses || []).filter(s => s.status === "busy").length;
  const awayCount = (statuses || []).filter(s => s.status === "away").length;

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Agent Availability</h1>
            <p className="text-sm text-muted-foreground">Manage your status and see team availability</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">My Status:</span>
            <Select value={myStatus} onValueChange={handleStatusChange}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>
                    <div className="flex items-center gap-2">
                      <opt.icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Online", count: onlineCount, icon: Wifi, cls: "text-green-600" },
            { label: "Busy", count: busyCount, icon: Phone, cls: "text-yellow-600" },
            { label: "Away", count: awayCount, icon: Coffee, cls: "text-orange-600" },
            { label: "Total Agents", count: (statuses || []).length, icon: Users, cls: "text-foreground" },
          ].map(stat => (
            <Card key={stat.label}>
              <CardContent className="p-4 flex items-center gap-3">
                <stat.icon className={`h-5 w-5 ${stat.cls}`} />
                <div>
                  <p className="text-2xl font-bold">{stat.count}</p>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Agent list */}
        {isLoading ? (
          <Skeleton className="h-64" />
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agent</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Seen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(statuses || []).map(agent => {
                    const profile = agent.profiles as any;
                    const statusOpt = STATUS_OPTIONS.find(s => s.value === agent.status) || STATUS_OPTIONS[3];
                    const isMe = agent.user_id === user?.id;
                    return (
                      <TableRow key={agent.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-medium">
                              {(profile?.full_name || "?").charAt(0).toUpperCase()}
                            </div>
                            <span className="text-sm font-medium">
                              {profile?.full_name || "Unknown"}
                              {isMe && <span className="text-xs text-muted-foreground ml-1">(You)</span>}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`${statusOpt.color} gap-1`}>
                            <statusOpt.icon className="h-3 w-3" />
                            {statusOpt.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDistanceToNow(new Date(agent.last_seen_at), { addSuffix: true })}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {(!statuses || statuses.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                        No agents have set their status yet
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AgentAvailability;
