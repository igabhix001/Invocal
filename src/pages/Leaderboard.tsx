import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trophy, Medal, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const rankings = [
  { rank: 1, name: "Alex Morgan", calls: 245, conversions: 42, rate: "17.1%", revenue: "$18,500", badge: "🥇" },
  { rank: 2, name: "Jordan Lee", calls: 220, conversions: 38, rate: "17.3%", revenue: "$16,200", badge: "🥈" },
  { rank: 3, name: "Sam Chen", calls: 198, conversions: 31, rate: "15.7%", revenue: "$14,800", badge: "🥉" },
  { rank: 4, name: "Taylor Kim", calls: 185, conversions: 28, rate: "15.1%", revenue: "$12,400", badge: "" },
  { rank: 5, name: "Casey Davis", calls: 172, conversions: 25, rate: "14.5%", revenue: "$11,200", badge: "" },
  { rank: 6, name: "Riley Brown", calls: 160, conversions: 22, rate: "13.8%", revenue: "$9,800", badge: "" },
];

const chartData = rankings.map(r => ({ name: r.name.split(" ")[0], calls: r.calls, conversions: r.conversions }));

const Leaderboard = () => (
  <DashboardLayout title="Leaderboard" subtitle="Team performance rankings">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[{ l: "Top Performer", v: "Alex Morgan", i: Trophy }, { l: "Best Conv. Rate", v: "Jordan Lee (17.3%)", i: TrendingUp }, { l: "Team Calls Today", v: "1,180", i: Medal }].map(s => (
          <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-yellow-500/10 flex items-center justify-center"><s.i className="h-5 w-5 text-yellow-600" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-lg font-bold font-display">{s.v}</p></div></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Performance Comparison</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={chartData}><XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /><Bar dataKey="calls" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} /><Bar dataKey="conversions" fill="hsl(var(--muted-foreground))" radius={[4, 4, 0, 0]} /></BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Rankings</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>#</TableHead><TableHead>Name</TableHead><TableHead>Calls</TableHead><TableHead>Conv.</TableHead><TableHead>Revenue</TableHead></TableRow></TableHeader>
              <TableBody>
                {rankings.map(r => (
                  <TableRow key={r.rank}>
                    <TableCell className="font-bold">{r.badge || r.rank}</TableCell>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell>{r.calls}</TableCell>
                    <TableCell>{r.conversions} ({r.rate})</TableCell>
                    <TableCell className="font-medium">{r.revenue}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  </DashboardLayout>
);

export default Leaderboard;
