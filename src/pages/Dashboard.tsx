import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Phone, Users, TrendingUp, Clock, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, subDays, startOfDay, isToday } from "date-fns";

const COLORS = ["hsl(var(--primary))", "hsl(var(--muted-foreground))", "hsl(var(--accent-foreground))", "hsl(var(--destructive))"];

const Dashboard = () => {
  const { data: leads } = useQuery({
    queryKey: ["dashboard-leads"],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("*");
      if (error) throw error;
      return data;
    },
  });

  const { data: calls } = useQuery({
    queryKey: ["dashboard-calls"],
    queryFn: async () => {
      const { data, error } = await supabase.from("calls").select("*");
      if (error) throw error;
      return data;
    },
  });

  const { data: recentCalls } = useQuery({
    queryKey: ["dashboard-recent-calls"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calls")
        .select("*, leads(first_name, last_name)")
        .order("created_at", { ascending: false })
        .limit(6);
      if (error) throw error;
      return data;
    },
  });

  const totalCallsToday = calls?.filter((c) => isToday(new Date(c.created_at))).length || 0;
  const activeLeads = leads?.length || 0;
  const avgDuration = calls?.length
    ? Math.round((calls.reduce((sum, c) => sum + (c.duration_seconds || 0), 0) / calls.length))
    : 0;
  const interestedLeads = leads?.filter((l) => l.interested === "Yes").length || 0;
  const conversionRate = activeLeads > 0 ? ((interestedLeads / activeLeads) * 100).toFixed(1) : "0";
  const avgMin = Math.floor(avgDuration / 60);
  const avgSec = avgDuration % 60;

  const kpis = [
    { title: "Total Calls Today", value: String(totalCallsToday), icon: Phone },
    { title: "Active Leads", value: String(activeLeads), icon: Users },
    { title: "Conversion Rate", value: `${conversionRate}%`, icon: TrendingUp },
    { title: "Avg Call Duration", value: `${avgMin}m ${avgSec}s`, icon: Clock },
  ];

  // Call volume by day (last 7 days)
  const callVolume = Array.from({ length: 7 }, (_, i) => {
    const day = subDays(new Date(), 6 - i);
    const dayStr = format(day, "EEE");
    const count = calls?.filter((c) => format(new Date(c.created_at), "yyyy-MM-dd") === format(day, "yyyy-MM-dd")).length || 0;
    return { day: dayStr, calls: count };
  });

  // Lead status breakdown
  const statusMap: Record<string, number> = {};
  leads?.forEach((l) => { statusMap[l.status] = (statusMap[l.status] || 0) + 1; });
  const statusBreakdown = Object.entries(statusMap).slice(0, 5).map(([name, value]) => ({ name, value }));

  return (
    <DashboardLayout title="Dashboard" subtitle="Overview of your performance">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => (
            <Card key={kpi.title}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{kpi.title}</p>
                    <p className="text-2xl font-bold font-display">{kpi.value}</p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <kpi.icon className="h-5 w-5 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2"><CardTitle className="text-sm">Call Volume (Last 7 Days)</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={callVolume}><XAxis dataKey="day" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /><Bar dataKey="calls" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} /></BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Lead Status</CardTitle></CardHeader>
            <CardContent className="flex justify-center">
              {statusBreakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart><Pie data={statusBreakdown} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ name, percent }) => `${name.substring(0, 12)} ${(percent * 100).toFixed(0)}%`}>{statusBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart>
                </ResponsiveContainer>
              ) : <p className="text-sm text-muted-foreground py-16">No leads yet</p>}
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Recent Activity</CardTitle></CardHeader>
          <CardContent>
            {recentCalls?.length ? (
              <div className="space-y-3">
                {recentCalls.map((c: any) => (
                  <div key={c.id} className="flex gap-3 text-sm">
                    <span className="text-muted-foreground text-xs whitespace-nowrap w-24 shrink-0">{format(new Date(c.created_at), "MMM d, h:mm a")}</span>
                    <span className="text-foreground">Call with {c.leads?.first_name} {c.leads?.last_name} — {c.detected_intent || "Unknown"} ({c.duration_seconds || 0}s)</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-muted-foreground">No recent activity</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
