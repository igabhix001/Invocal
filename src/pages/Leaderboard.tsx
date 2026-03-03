import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trophy, Medal, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const Leaderboard = () => {
  const { data: profiles } = useQuery({ queryKey: ["leaderboard-profiles"], queryFn: async () => { const { data } = await supabase.from("profiles").select("*"); return data || []; } });
  const { data: calls } = useQuery({ queryKey: ["leaderboard-calls"], queryFn: async () => { const { data } = await supabase.from("calls").select("*, leads(user_id)"); return data || []; } });

  // Build rankings by user
  const userStats: Record<string, { calls: number; name: string }> = {};
  (profiles || []).forEach(p => { userStats[p.id] = { calls: 0, name: p.full_name || "Unknown" }; });
  (calls || []).forEach((c: any) => {
    const uid = c.leads?.user_id;
    if (uid && userStats[uid]) userStats[uid].calls++;
  });

  const rankings = Object.entries(userStats)
    .map(([id, stats]) => ({ id, ...stats }))
    .sort((a, b) => b.calls - a.calls);

  const badges = ["🥇", "🥈", "🥉"];
  const chartData = rankings.slice(0, 6).map(r => ({ name: r.name.split(" ")[0] || "User", calls: r.calls }));
  const totalCalls = rankings.reduce((s, r) => s + r.calls, 0);

  return (
    <DashboardLayout title="Leaderboard" subtitle="Team performance rankings">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Top Performer", v: rankings[0]?.name || "—", i: Trophy }, { l: "Team Members", v: String(rankings.length), i: Medal }, { l: "Team Calls", v: String(totalCalls), i: TrendingUp }].map(s => (
            <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-yellow-500/10 flex items-center justify-center"><s.i className="h-5 w-5 text-yellow-600" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-lg font-bold font-display">{s.v}</p></div></CardContent></Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Performance Comparison</CardTitle></CardHeader>
            <CardContent>
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}><BarChart data={chartData}><XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /><Bar dataKey="calls" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
              ) : <p className="text-sm text-muted-foreground text-center py-16">No data</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Rankings</CardTitle></CardHeader>
            <CardContent>
              {rankings.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>#</TableHead><TableHead>Name</TableHead><TableHead>Calls</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {rankings.map((r, i) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-bold">{badges[i] || i + 1}</TableCell>
                        <TableCell className="font-medium">{r.name}</TableCell>
                        <TableCell>{r.calls}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : <p className="text-sm text-muted-foreground text-center py-8">No team data</p>}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Leaderboard;
