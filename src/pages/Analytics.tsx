import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Phone, PhoneCall, PhoneOff, Users, ThumbsUp, UserCheck, TrendingUp, Voicemail, AlertCircle
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import DirectionTrendChart from "@/components/analytics/DirectionTrendChart";
import CallVolumeHeatmap from "@/components/analytics/CallVolumeHeatmap";
import AHTTrendChart from "@/components/analytics/AHTTrendChart";
import AgentPerformanceChart from "@/components/analytics/AgentPerformanceChart";
import ConversionFunnelChart from "@/components/analytics/ConversionFunnelChart";
import CostTrackingChart from "@/components/analytics/CostTrackingChart";
import SentimentBreakdownChart from "@/components/analytics/SentimentBreakdownChart";
import ExportButtons from "@/components/analytics/ExportButtons";

const COLORS = [
  "hsl(145 63% 42%)",
  "hsl(45 93% 47%)",
  "hsl(0 84% 60%)",
  "hsl(220 14% 60%)",
  "hsl(270 60% 55%)",
  "hsl(30 90% 50%)",
  "hsl(190 70% 45%)",
];

const DATE_RANGES = [
  { label: "7d", days: 7 },
  { label: "14d", days: 14 },
  { label: "30d", days: 30 },
  { label: "All", days: 0 },
];

const Analytics = () => {
  const { user } = useAuth();
  const [leads, setLeads] = useState<any[]>([]);
  const [calls, setCalls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [range, setRange] = useState(30);

  const fetchData = () => {
    if (!user) return;
    setLoading(true);
    setIsError(false);
    Promise.all([
      supabase.from("leads").select("*"),
      supabase.from("calls").select("*"),
    ]).then(([leadsRes, callsRes]) => {
      setLeads(leadsRes.data || []);
      setCalls(callsRes.data || []);
      setLoading(false);
    }).catch((err) => {
      console.error(err);
      setIsError(true);
      setLoading(false);
    });
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const filteredCalls = useMemo(() => {
    if (range === 0) return calls;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - range);
    return calls.filter((c) => new Date(c.created_at) >= cutoff);
  }, [calls, range]);

  const filteredLeads = useMemo(() => {
    if (range === 0) return leads;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - range);
    return leads.filter((l) => new Date(l.updated_at) >= cutoff);
  }, [leads, range]);

  const stats = useMemo(() => {
    const total = filteredLeads.length;
    const called = filteredLeads.filter((l) => l.status === "Called").length;
    const waiting = filteredLeads.filter((l) => l.status === "Waiting").length;
    const failed = filteredLeads.filter((l) => l.status === "Failed").length;
    const reached = filteredLeads.filter((l) => l.reached === "Yes").length;
    const interested = filteredLeads.filter((l) => l.interested === "Yes").length;
    const reachRate = called > 0 ? Math.round((reached / called) * 100) : 0;
    const interestRate = reached > 0 ? Math.round((interested / reached) * 100) : 0;
    const totalCallDuration = filteredCalls.reduce((sum, c) => sum + (c.duration_seconds || 0), 0);
    const avgCallDuration = filteredCalls.length > 0 ? Math.round(totalCallDuration / filteredCalls.length) : 0;
    const amdCalls = filteredCalls.filter((c) => c.answered_by_machine === true).length;
    const voicemailRate = filteredCalls.length > 0 ? Math.round((amdCalls / filteredCalls.length) * 100) : 0;
    const totalCost = filteredCalls.reduce((s, c) => s + (c.cost || 0), 0);
    return { total, called, waiting, failed, reached, interested, reachRate, interestRate, totalCallDuration, avgCallDuration, amdCalls, voicemailRate, totalCost };
  }, [filteredLeads, filteredCalls]);

  const statusData = useMemo(() => [
    { name: "Called", value: stats.called },
    { name: "Waiting", value: stats.waiting },
    { name: "Failed", value: stats.failed },
    { name: "Other", value: stats.total - stats.called - stats.waiting - stats.failed },
  ].filter(d => d.value > 0), [stats]);

  const dispositionData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredCalls.forEach((c) => {
      const d = c.disposition || "No Disposition";
      counts[d] = (counts[d] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filteredCalls]);

  const amdData = useMemo(() => [
    { name: "Human Answered", value: filteredCalls.length - stats.amdCalls },
    { name: "Voicemail/Machine", value: stats.amdCalls },
  ].filter(d => d.value > 0), [filteredCalls, stats]);

  const outcomeData = useMemo(() => [
    { name: "Reached & Interested", value: stats.interested },
    { name: "Reached & Not Interested", value: stats.reached - stats.interested },
    { name: "Not Reached", value: stats.called - stats.reached },
  ].filter(d => d.value > 0), [stats]);

  const dailyData = useMemo(() => {
    const byDay: Record<string, { calls: number; reached: number; interested: number }> = {};
    filteredCalls.forEach((c) => {
      const day = new Date(c.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      if (!byDay[day]) byDay[day] = { calls: 0, reached: 0, interested: 0 };
      byDay[day].calls++;
    });
    filteredLeads.forEach((l) => {
      if (l.status !== "Called") return;
      const day = new Date(l.updated_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      if (!byDay[day]) byDay[day] = { calls: 0, reached: 0, interested: 0 };
      if (l.reached === "Yes") byDay[day].reached++;
      if (l.interested === "Yes") byDay[day].interested++;
    });
    return Object.entries(byDay).map(([date, d]) => ({ date, ...d }));
  }, [filteredCalls, filteredLeads]);

  if (loading) {
    return (
      <DashboardLayout title="Analytics" subtitle="Call performance and conversion insights">
        <div className="flex flex-1 items-center justify-center">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  if (isError) return (
    <DashboardLayout title="Analytics" subtitle="Call performance and conversion insights">
      <div className="flex flex-col items-center justify-center p-12 gap-4">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <p className="text-muted-foreground">Failed to load data. Please try again.</p>
        <Button variant="outline" onClick={() => fetchData()}>Retry</Button>
      </div>
    </DashboardLayout>
  );

  const statCards = [
    { label: "Total Leads", value: stats.total, icon: Users },
    { label: "Called", value: stats.called, icon: PhoneCall },
    { label: "Reach Rate", value: `${stats.reachRate}%`, icon: UserCheck },
    { label: "Interest Rate", value: `${stats.interestRate}%`, icon: ThumbsUp },
    { label: "Total Calls", value: filteredCalls.length, icon: Phone },
    { label: "Avg Duration", value: `${stats.avgCallDuration}s`, icon: TrendingUp },
    { label: "Voicemails", value: stats.amdCalls, icon: Voicemail },
    { label: "Voicemail Rate", value: `${stats.voicemailRate}%`, icon: PhoneOff },
  ];

  return (
    <DashboardLayout
      title="Analytics"
      subtitle="Call performance and conversion insights"
      actions={<ExportButtons leads={filteredLeads} calls={filteredCalls} />}
    >
      <div className="flex-1 overflow-auto p-6 space-y-6">
        {/* Date Range Filter */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground mr-1">Period:</span>
          {DATE_RANGES.map((r) => (
            <Button
              key={r.label}
              size="sm"
              variant={range === r.days ? "default" : "outline"}
              onClick={() => setRange(r.days)}
            >
              {r.label}
            </Button>
          ))}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
          {statCards.map((s) => (
            <Card key={s.label}>
              <CardContent className="p-4 text-center">
                <s.icon className="h-5 w-5 text-primary mx-auto mb-2" />
                <p className="text-2xl font-bold font-display">{s.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="funnel">Funnel</TabsTrigger>
            <TabsTrigger value="costs">Costs</TabsTrigger>
            <TabsTrigger value="agents">Agents</TabsTrigger>
            <TabsTrigger value="advanced">Advanced</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="text-base">Lead Status Distribution</CardTitle></CardHeader>
                <CardContent>
                  {statusData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie data={statusData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" label>
                          {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Legend /><Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : <p className="text-center text-muted-foreground py-12">No data yet</p>}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Call Outcomes</CardTitle></CardHeader>
                <CardContent>
                  {outcomeData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie data={outcomeData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" label>
                          {outcomeData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Legend /><Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : <p className="text-center text-muted-foreground py-12">No data yet</p>}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="text-base">Answering Machine Detection</CardTitle></CardHeader>
                <CardContent>
                  {amdData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie data={amdData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" label>
                          {amdData.map((_, i) => <Cell key={i} fill={i === 0 ? "hsl(145 63% 42%)" : "hsl(0 84% 60%)"} />)}
                        </Pie>
                        <Legend /><Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : <p className="text-center text-muted-foreground py-12">No call data yet</p>}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Disposition Breakdown</CardTitle></CardHeader>
                <CardContent>
                  {dispositionData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={250}>
                      <BarChart data={dispositionData} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                        <XAxis type="number" tick={{ fontSize: 12 }} />
                        <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={120} />
                        <Tooltip />
                        <Bar dataKey="value" fill="hsl(220 70% 55%)" name="Count" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <p className="text-center text-muted-foreground py-12">No dispositions recorded yet</p>}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle className="text-base">Daily Activity</CardTitle></CardHeader>
              <CardContent>
                {dailyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={dailyData}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip /><Legend />
                      <Bar dataKey="calls" fill="hsl(145 63% 42%)" name="Calls" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="reached" fill="hsl(45 93% 47%)" name="Reached" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="interested" fill="hsl(220 70% 55%)" name="Interested" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-center text-muted-foreground py-12">No call data yet</p>}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="funnel" className="space-y-6">
            <ConversionFunnelChart leads={filteredLeads} calls={filteredCalls} />
          </TabsContent>

          <TabsContent value="costs" className="space-y-6">
            <CostTrackingChart calls={filteredCalls} leads={filteredLeads} />
          </TabsContent>

          <TabsContent value="agents" className="space-y-6">
            <AgentPerformanceChart calls={filteredCalls} />
            <SentimentBreakdownChart calls={filteredCalls} />
          </TabsContent>

          <TabsContent value="advanced" className="space-y-6">
            <DirectionTrendChart calls={filteredCalls} />
            <div className="grid gap-6 md:grid-cols-2">
              <CallVolumeHeatmap calls={filteredCalls} />
              <AHTTrendChart calls={filteredCalls} />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Analytics;
