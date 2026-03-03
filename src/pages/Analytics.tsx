import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ArrowLeft, Phone, PhoneCall, PhoneOff, Users, ThumbsUp, UserCheck, TrendingUp,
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
];

const Analytics = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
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
    const waiting = leads.filter((l) => l.status === "Waiting to be called").length;
    const failed = leads.filter((l) => l.status === "Failed").length;
    const reached = leads.filter((l) => l.reached === "Yes").length;
    const interested = leads.filter((l) => l.interested === "Yes").length;
    const reachRate = called > 0 ? Math.round((reached / called) * 100) : 0;
    const interestRate = reached > 0 ? Math.round((interested / reached) * 100) : 0;
    const totalCallDuration = calls.reduce((sum, c) => sum + (c.duration_seconds || 0), 0);
    const avgCallDuration = calls.length > 0 ? Math.round(totalCallDuration / calls.length) : 0;

    return { total, called, waiting, failed, reached, interested, reachRate, interestRate, totalCallDuration, avgCallDuration };
  }, [leads, calls]);

  const statusData = useMemo(() => [
    { name: "Called", value: stats.called },
    { name: "Waiting", value: stats.waiting },
    { name: "Failed", value: stats.failed },
    { name: "Other", value: stats.total - stats.called - stats.waiting - stats.failed },
  ].filter(d => d.value > 0), [stats]);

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
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const statCards = [
    { label: "Total Leads", value: stats.total, icon: Users },
    { label: "Called", value: stats.called, icon: PhoneCall },
    { label: "Reach Rate", value: `${stats.reachRate}%`, icon: UserCheck },
    { label: "Interest Rate", value: `${stats.interestRate}%`, icon: ThumbsUp },
    { label: "Total Calls", value: calls.length, icon: Phone },
    { label: "Avg Duration", value: `${stats.avgCallDuration}s`, icon: TrendingUp },
  ];

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-8">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold font-display">Analytics</h1>
            <p className="text-sm text-muted-foreground">Call performance and conversion insights</p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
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

        <div className="grid gap-6 md:grid-cols-2 mb-8">
          {/* Status Pie */}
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

          {/* Outcome Pie */}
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

        {/* Daily Bar Chart */}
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
    </div>
  );
};

export default Analytics;
