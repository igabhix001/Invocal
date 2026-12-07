import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Phone, Users, TrendingUp, Clock, Activity, CheckCircle, Zap, Upload, Plus, FileText, AlertCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { KpiSkeleton, ChartSkeleton, TableSkeleton } from "@/components/DashboardSkeleton";
import { supabase } from "@/integrations/supabase/client";
import { format, subDays, isToday } from "date-fns";

// Safely parse a date string — returns null if the input is missing or invalid
const safeDate = (s: string | null | undefined): Date | null => {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};
import { useNavigate } from "react-router-dom";
import { useSubAccount } from "@/hooks/useSubAccount";

const COLORS = ["hsl(var(--primary))", "hsl(var(--muted-foreground))", "hsl(var(--accent-foreground))", "hsl(var(--destructive))", "hsl(var(--ring))"];

const Dashboard = () => {
  const navigate = useNavigate();
  const { activeSubAccountId } = useSubAccount();

  const { data: leads, isError: isLeadsError, refetch: refetchLeads } = useQuery({
    queryKey: ["dashboard-leads", activeSubAccountId],
    queryFn: async () => {
      let q = supabase.from("leads").select("*");
      if (activeSubAccountId) q = q.eq("sub_account_id", activeSubAccountId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const { data: calls } = useQuery({
    queryKey: ["dashboard-calls", activeSubAccountId],
    queryFn: async () => {
      let q = supabase.from("calls").select("*");
      if (activeSubAccountId) q = q.eq("sub_account_id", activeSubAccountId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const { data: recentCalls } = useQuery({
    queryKey: ["dashboard-recent-calls", activeSubAccountId],
    queryFn: async () => {
      let q = supabase
        .from("calls")
        .select("*, leads(first_name, last_name)")
        .order("created_at", { ascending: false })
        .limit(6);
      if (activeSubAccountId) q = q.eq("sub_account_id", activeSubAccountId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const { data: activeCalls } = useQuery({
    queryKey: ["dashboard-active-calls", activeSubAccountId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("active_calls")
        .select("id")
        .eq("status", "in-progress");
      if (error) throw error;
      return data;
    },
    refetchInterval: 10000,
  });

  const { data: followUpLeads } = useQuery({
    queryKey: ["dashboard-followups", activeSubAccountId],
    queryFn: async () => {
      const todayStr = format(new Date(), "yyyy-MM-dd");
      let q = supabase
        .from("leads")
        .select("id, first_name, last_name, phone, follow_up, status")
        .gte("follow_up", todayStr)
        .lte("follow_up", todayStr + "T23:59:59")
        .limit(8);
      if (activeSubAccountId) q = q.eq("sub_account_id", activeSubAccountId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const { data: campaigns } = useQuery({
    queryKey: ["dashboard-campaigns", activeSubAccountId],
    queryFn: async () => {
      let q = supabase
        .from("campaigns")
        .select("id, name, status")
        .in("status", ["Active", "Running", "Scheduled"]);
      if (activeSubAccountId) q = q.eq("sub_account_id", activeSubAccountId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const { data: campaignLeads } = useQuery({
    queryKey: ["dashboard-campaign-leads", activeSubAccountId, campaigns?.length],
    queryFn: async () => {
      const campaignIds = (campaigns || []).map((c) => c.id);
      if (activeSubAccountId && campaignIds.length === 0) return [];
      let q = supabase.from("campaign_leads").select("campaign_id, called, converted");
      if (activeSubAccountId && campaignIds.length > 0) {
        q = q.in("campaign_id", campaignIds);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  // KPI calculations
  const todayCalls = calls?.filter((c) => { const d = safeDate(c.created_at); return d ? isToday(d) : false; }) || [];
  const totalCallsToday = todayCalls.length;
  const activeLeads = leads?.length || 0;
  const avgDuration = calls?.length
    ? Math.round(calls.reduce((sum, c) => sum + (c.duration_seconds || 0), 0) / calls.length)
    : 0;
  const interestedLeads = leads?.filter((l) => l.interested === "Yes").length || 0;
  const conversionRate = activeLeads > 0 ? ((interestedLeads / activeLeads) * 100).toFixed(1) : "0";
  const avgMin = Math.floor(avgDuration / 60);
  const avgSec = avgDuration % 60;
  const liveCallCount = activeCalls?.length || 0;

  const answeredToday = todayCalls.filter((c) => c.call_status === "completed" || c.disposition === "Answered").length;
  const answeredRate = totalCallsToday > 0 ? ((answeredToday / totalCallsToday) * 100).toFixed(0) : "—";

  const kpis = [
    { title: "Total Calls Today", value: String(totalCallsToday), icon: Phone },
    { title: "Live Calls", value: String(liveCallCount), icon: Activity, highlight: liveCallCount > 0 },
    { title: "Active Leads", value: String(activeLeads), icon: Users },
    { title: "Conversion Rate", value: `${conversionRate}%`, icon: TrendingUp },
    { title: "Avg Call Duration", value: `${avgMin}m ${avgSec}s`, icon: Clock },
    { title: "Answered Rate", value: answeredRate === "—" ? "—" : `${answeredRate}%`, icon: CheckCircle },
  ];

  // Call volume by day (last 7 days)
  const callVolume = Array.from({ length: 7 }, (_, i) => {
    const day = subDays(new Date(), 6 - i);
    const dayStr = format(day, "EEE");
    const dayKey = format(day, "yyyy-MM-dd");
    const count = calls?.filter((c) => { const d = safeDate(c.created_at); return d ? format(d, "yyyy-MM-dd") === dayKey : false; }).length || 0;
    return { day: dayStr, calls: count };
  });

  // Lead status breakdown
  const statusMap: Record<string, number> = {};
  leads?.forEach((l) => { statusMap[l.status] = (statusMap[l.status] || 0) + 1; });
  const statusBreakdown = Object.entries(statusMap).slice(0, 5).map(([name, value]) => ({ name, value }));

  // Today's disposition breakdown
  const dispMap: Record<string, number> = {};
  todayCalls.forEach((c) => {
    const d = c.disposition || "Unknown";
    dispMap[d] = (dispMap[d] || 0) + 1;
  });
  const dispositionData = Object.entries(dispMap).map(([name, value]) => ({ name, value }));

  // Sentiment trend (last 7 days)
  const sentimentTrend = Array.from({ length: 7 }, (_, i) => {
    const day = subDays(new Date(), 6 - i);
    const dayKey2 = format(day, "yyyy-MM-dd");
    const dayCalls = calls?.filter((c) => { const d = safeDate(c.created_at); return d ? format(d, "yyyy-MM-dd") === dayKey2 && c.sentiment_score != null : false; }) || [];
    const avg = dayCalls.length > 0
      ? Math.round(dayCalls.reduce((s, c) => s + (c.sentiment_score || 0), 0) / dayCalls.length)
      : null;
    return { day: format(day, "EEE"), score: avg };
  });

  // Campaign performance
  const campaignPerf = campaigns?.map((c) => {
    const cls = campaignLeads?.filter((cl) => cl.campaign_id === c.id) || [];
    return {
      id: c.id,
      name: c.name,
      status: c.status,
      total: cls.length,
      called: cls.filter((cl) => cl.called).length,
      converted: cls.filter((cl) => cl.converted).length,
    };
  }) || [];

  const quickActions = [
    { label: "Start Dialer", icon: Phone, path: "/call-queue" },
    { label: "Import Contacts", icon: Upload, path: "/" },
    { label: "New Campaign", icon: Plus, path: "/campaigns" },
    { label: "View Reports", icon: FileText, path: "/reports" },
  ];

  const isLoading = !leads && !calls;
  const isError = isLeadsError;

  if (isError) return (
    <DashboardLayout title="Dashboard" subtitle="Overview of your performance">
      <div className="flex flex-col items-center justify-center p-12 gap-4">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <p className="text-muted-foreground">Failed to load data. Please try again.</p>
        <Button variant="outline" onClick={() => refetchLeads()}>Retry</Button>
      </div>
    </DashboardLayout>
  );

  return (
    <DashboardLayout title="Dashboard" subtitle="Overview of your performance">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2">
          {quickActions.map((a) => (
            <Button key={a.label} variant="outline" size="sm" onClick={() => navigate(a.path)} className="gap-2">
              <a.icon className="h-4 w-4" />
              {a.label}
            </Button>
          ))}
        </div>

        {/* KPI Cards */}
        {isLoading ? <KpiSkeleton /> : <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {kpis.map((kpi) => (
            <Card key={kpi.title} className={kpi.highlight ? "border-primary/50 bg-primary/5" : ""}>
              <CardContent className="p-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-[11px] text-muted-foreground truncate">{kpi.title}</p>
                    <p className="text-xl font-bold font-display">{kpi.value}</p>
                  </div>
                  <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                    <kpi.icon className="h-4 w-4 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>}

        {/* Row: Call Volume + Lead Status */}
        {isLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2"><ChartSkeleton /></div>
            <ChartSkeleton />
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2"><CardTitle className="text-sm">Call Volume (Last 7 Days)</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={callVolume}><XAxis dataKey="day" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="calls" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} /></BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Lead Status</CardTitle></CardHeader>
            <CardContent className="flex justify-center">
              {statusBreakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart><Pie data={statusBreakdown} cx="50%" cy="50%" innerRadius={45} outerRadius={75} dataKey="value" label={({ name, percent }) => `${name.substring(0, 10)} ${(percent * 100).toFixed(0)}%`}>{statusBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart>
                </ResponsiveContainer>
              ) : <p className="text-sm text-muted-foreground py-16">No leads yet</p>}
            </CardContent>
          </Card>
        </div>)}

        {/* Row: Disposition Breakdown + Sentiment Trend */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Today's Disposition Breakdown</CardTitle></CardHeader>
            <CardContent>
              {dispositionData.length > 0 ? (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={dispositionData} layout="vertical">
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={90} />
                    <Tooltip />
                    <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="text-sm text-muted-foreground py-12 text-center">No calls today</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Sentiment Trend (7 Days)</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={sentimentTrend}>
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="score" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Row: Follow-Ups + Campaign Performance */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Today's Follow-Ups</CardTitle></CardHeader>
            <CardContent>
              {followUpLeads?.length ? (
                <div className="space-y-2">
                  {followUpLeads.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between text-sm p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => navigate(`/leads/${l.id}`)}
                    >
                      <span className="font-medium text-foreground">{l.first_name} {l.last_name}</span>
                      <span className="text-xs text-muted-foreground">{l.status}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-muted-foreground py-8 text-center">No follow-ups today</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Campaign Performance</CardTitle></CardHeader>
            <CardContent>
              {campaignPerf.length > 0 ? (
                <div className="space-y-2">
                  {campaignPerf.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between text-sm p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => navigate(`/campaigns/${c.id}`)}
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">{c.name}</p>
                        <p className="text-xs text-muted-foreground">{c.called}/{c.total} called · {c.converted} converted</p>
                      </div>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">{c.status}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-muted-foreground py-8 text-center">No active campaigns</p>}
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Recent Activity</CardTitle></CardHeader>
          <CardContent>
            {recentCalls?.length ? (
              <div className="space-y-3">
                {recentCalls.map((c: any) => (
                  <div key={c.id} className="flex gap-3 text-sm">
                    <span className="text-muted-foreground text-xs whitespace-nowrap w-24 shrink-0">{safeDate(c.created_at) ? format(safeDate(c.created_at)!, "MMM d, h:mm a") : "—"}</span>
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
