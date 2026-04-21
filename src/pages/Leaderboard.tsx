import { useMemo } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trophy, Medal, TrendingUp, DollarSign, Clock, ThumbsUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import ExportButtons from "@/components/analytics/ExportButtons";

const Leaderboard = () => {
  const { data: profiles } = useQuery({ queryKey: ["leaderboard-profiles"], queryFn: async () => { const { data } = await supabase.from("profiles").select("*"); return data || []; } });
  const { data: calls } = useQuery({ queryKey: ["leaderboard-calls"], queryFn: async () => { const { data } = await supabase.from("calls").select("*, leads(user_id)"); return data || []; } });
  const { data: leads } = useQuery({ queryKey: ["leaderboard-leads"], queryFn: async () => { const { data } = await supabase.from("leads").select("*"); return data || []; } });

  const allCalls = useMemo(() => calls || [], [calls]);
  const allLeads = useMemo(() => leads || [], [leads]);

  const rankings = useMemo(() => {
    const userStats: Record<string, { calls: number; name: string; totalDuration: number; totalCost: number; sentimentSum: number; sentimentCount: number; conversions: number }> = {};
    (profiles || []).forEach(p => {
      userStats[p.id] = { calls: 0, name: p.full_name || "Unknown", totalDuration: 0, totalCost: 0, sentimentSum: 0, sentimentCount: 0, conversions: 0 };
    });
    allCalls.forEach((c: any) => {
      const uid = c.leads?.user_id;
      if (uid && userStats[uid]) {
        userStats[uid].calls++;
        userStats[uid].totalDuration += c.duration_seconds || 0;
        userStats[uid].totalCost += c.cost || 0;
        if (c.sentiment_score != null) {
          userStats[uid].sentimentSum += c.sentiment_score;
          userStats[uid].sentimentCount++;
        }
      }
    });
    allLeads.forEach(l => {
      if ((l.status === "Converted" || l.status === "Done") && l.user_id && userStats[l.user_id]) {
        userStats[l.user_id].conversions++;
      }
    });

    return Object.entries(userStats)
      .map(([id, s]) => ({
        id,
        ...s,
        avgDuration: s.calls > 0 ? Math.round(s.totalDuration / s.calls) : 0,
        avgSentiment: s.sentimentCount > 0 ? Math.round(s.sentimentSum / s.sentimentCount) : 0,
      }))
      .sort((a, b) => b.calls - a.calls);
  }, [profiles, allCalls, allLeads]);

  const badges = ["🥇", "🥈", "🥉"];
  const chartData = rankings.slice(0, 6).map(r => ({ name: r.name.split(" ")[0] || "User", calls: r.calls, conversions: r.conversions }));
  const totalCalls = rankings.reduce((s, r) => s + r.calls, 0);
  const totalConversions = rankings.reduce((s, r) => s + r.conversions, 0);

  // Radar chart for top performer
  const topPerformer = rankings[0];
  const radarData = topPerformer ? [
    { metric: "Calls", value: Math.min(topPerformer.calls, 100) },
    { metric: "Duration", value: Math.min(topPerformer.avgDuration / 3, 100) },
    { metric: "Sentiment", value: topPerformer.avgSentiment },
    { metric: "Conversions", value: Math.min(topPerformer.conversions * 10, 100) },
  ] : [];

  return (
    <DashboardLayout
      title="Leaderboard"
      subtitle="Team performance rankings"
      actions={<ExportButtons leads={allLeads} calls={allCalls} />}
    >
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[
            { l: "Top Performer", v: rankings[0]?.name || "—", i: Trophy },
            { l: "Team Members", v: String(rankings.length), i: Medal },
            { l: "Team Calls", v: String(totalCalls), i: TrendingUp },
            { l: "Conversions", v: String(totalConversions), i: ThumbsUp },
          ].map(s => (
            <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-yellow-500/10 flex items-center justify-center"><s.i className="h-5 w-5 text-yellow-600" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-lg font-bold font-display">{s.v}</p></div></CardContent></Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Performance Comparison</CardTitle></CardHeader>
            <CardContent>
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="calls" fill="hsl(var(--primary))" name="Calls" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="conversions" fill="hsl(145 63% 42%)" name="Conversions" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="text-sm text-muted-foreground text-center py-16">No data</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Top Performer Profile</CardTitle></CardHeader>
            <CardContent>
              {radarData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <RadarChart data={radarData}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11 }} />
                    <PolarRadiusAxis tick={{ fontSize: 10 }} />
                    <Radar dataKey="value" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} />
                  </RadarChart>
                </ResponsiveContainer>
              ) : <p className="text-sm text-muted-foreground text-center py-16">No data</p>}
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Full Rankings</CardTitle></CardHeader>
          <CardContent>
            {rankings.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Calls</TableHead>
                    <TableHead>Avg Duration</TableHead>
                    <TableHead>Conversions</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Avg Sentiment</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rankings.map((r, i) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-bold">{badges[i] || i + 1}</TableCell>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell>{r.calls}</TableCell>
                      <TableCell>{Math.floor(r.avgDuration / 60)}m {r.avgDuration % 60}s</TableCell>
                      <TableCell>{r.conversions}</TableCell>
                      <TableCell>${r.totalCost.toFixed(2)}</TableCell>
                      <TableCell>{r.avgSentiment || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No team data</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Leaderboard;
