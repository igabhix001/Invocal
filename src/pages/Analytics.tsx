import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Phone, PhoneCall, PhoneOff, Users, ThumbsUp, UserCheck, TrendingUp, Voicemail,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";

const COLORS = [
  "hsl(145 63% 42%)",
  "hsl(45 93% 47%)",
  "hsl(0 84% 60%)",
  "hsl(220 14% 60%)",
  "hsl(270 60% 55%)",
  "hsl(30 90% 50%)",
  "hsl(190 70% 45%)",
];

const Analytics = () => {
  const { user } = useAuth();
  const [leads, setLeads] = useState<any[]>([]);
  const [calls, setCalls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      supabase.from("leads").select("*"),
      supabase.from("calls").select("*"),
    ]).then(([leadsRes, callsRes]) => {
      setLeads(leadsRes.data || []);
      setCalls(callsRes.data || []);
      setLoading(false);
    });
  }, [user]);

  const stats = useMemo(() => {
    const total = leads.length;
    const called = leads.filter((l) => l.status === "Called").length;
    const waiting = leads.filter((l) => l.status === "Waiting").length;
    const failed = leads.filter((l) => l.status === "Failed").length;
    const reached = leads.filter((l) => l.reached === "Yes").length;
    const interested = leads.filter((l) => l.interested === "Yes").length;
    const reachRate = called > 0 ? Math.round((reached / called) * 100) : 0;
    const interestRate = reached > 0 ? Math.round((interested / reached) * 100) : 0;
    const totalCallDuration = calls.reduce((sum, c) => sum + (c.duration_seconds || 0), 0);
    const avgCallDuration = calls.length > 0 ? Math.round(totalCallDuration / calls.length) : 0;

    // AMD stats
    const amdCalls = calls.filter((c) => c.answered_by_machine === true).length;
    const voicemailRate = calls.length > 0 ? Math.round((amdCalls / calls.length) * 100) : 0;

    return { total, called, waiting, failed, reached, interested, reachRate, interestRate, totalCallDuration, avgCallDuration, amdCalls, voicemailRate };
  }, [leads, calls]);

  const statusData = useMemo(() => [
    { name: "Called", value: stats.called },
    { name: "Waiting", value: stats.waiting },
    { name: "Failed", value: stats.failed },
    { name: "Other", value: stats.total - stats.called - stats.waiting - stats.failed },
  ].filter(d => d.value > 0), [stats]);

  const dispositionData = useMemo(() => {
    const counts: Record<string, number> = {};
    calls.forEach((c) => {
      const d = c.disposition || "No Disposition";
      counts[d] = (counts[d] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [calls]);

  const amdData = useMemo(() => [
    { name: "Human Answered", value: calls.length - stats.amdCalls },
    { name: "Voicemail/Machine", value: stats.amdCalls },
  ].filter(d => d.value > 0), [calls, stats]);

  const outcomeData = useMemo(() => [
    { name: "Reached & Interested", value: stats.interested },
    { name: "Reached & Not Interested", value: stats.reached - stats.interested },
    { name: "Not Reached", value: stats.called - stats.reached },
  ].filter(d => d.value > 0), [stats]);

  const dailyData = useMemo(() => {
    const byDay: Record<string, { calls: number; reached: number; interested: number }> = {};
    calls.forEach((c) => {
      const day = new Date(c.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      if (!byDay[day]) byDay[day] = { calls: 0, reached: 0, interested: 0 };
      byDay[day].calls++;
    });
    leads.forEach((l) => {
      if (l.status !== "Called") return;
      const day = new Date(l.updated_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      if (!byDay[day]) byDay[day] = { calls: 0, reached: 0, interested: 0 };
      if (l.reached === "Yes") byDay[day].reached++;
      if (l.interested === "Yes") byDay[day].interested++;
    });
    return Object.entries(byDay).map(([date, d]) => ({ date, ...d }));
  }, [calls, leads]);

  if (loading) {
    return (
      <DashboardLayout title="Analytics" subtitle="Call performance and conversion insights">
        <div className="flex flex-1 items-center justify-center">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  const statCards = [
    { label: "Total Leads", value: stats.total, icon: Users },
    { label: "Called", value: stats.called, icon: PhoneCall },
    { label: "Reach Rate", value: `${stats.reachRate}%`, icon: UserCheck },
    { label: "Interest Rate", value: `${stats.interestRate}%`, icon: ThumbsUp },
    { label: "Total Calls", value: calls.length, icon: Phone },
    { label: "Avg Duration", value: `${stats.avgCallDuration}s`, icon: TrendingUp },
    { label: "Voicemails", value: stats.amdCalls, icon: Voicemail },
    { label: "Voicemail Rate", value: `${stats.voicemailRate}%`, icon: PhoneOff },
  ];

  return (
    <DashboardLayout title="Analytics" subtitle="Call performance and conversion insights">
      <div className="flex-1 overflow-auto p-6 space-y-6">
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

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Lead Status Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              {statusData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={statusData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" label>
                      {statusData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Legend />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-muted-foreground py-12">No data yet</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Call Outcomes</CardTitle>
            </CardHeader>
            <CardContent>
              {outcomeData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={outcomeData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" label>
                      {outcomeData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Legend />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-muted-foreground py-12">No data yet</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Answering Machine Detection</CardTitle>
            </CardHeader>
            <CardContent>
              {amdData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={amdData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" label>
                      {amdData.map((_, i) => (
                        <Cell key={i} fill={i === 0 ? "hsl(145 63% 42%)" : "hsl(0 84% 60%)"} />
                      ))}
                    </Pie>
                    <Legend />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-muted-foreground py-12">No call data yet</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Disposition Breakdown</CardTitle>
            </CardHeader>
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
              ) : (
                <p className="text-center text-muted-foreground py-12">No dispositions recorded yet</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daily Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {dailyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="calls" fill="hsl(145 63% 42%)" name="Calls" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="reached" fill="hsl(45 93% 47%)" name="Reached" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="interested" fill="hsl(220 70% 55%)" name="Interested" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-muted-foreground py-12">No call data yet</p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Analytics;
