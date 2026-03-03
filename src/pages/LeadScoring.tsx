import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Star, TrendingUp } from "lucide-react";

const distribution = [
  { range: "0-20", count: 120 }, { range: "21-40", count: 280 }, { range: "41-60", count: 450 },
  { range: "61-80", count: 620 }, { range: "81-100", count: 372 },
];

const topLeads = [
  { name: "John Smith", company: "Acme Corp", score: 95, factors: ["Decision Maker", "Budget Confirmed", "Timeline: Q1"] },
  { name: "Tom Brown", company: "GlobalCorp", score: 91, factors: ["Enterprise", "Multiple Touchpoints", "High Engagement"] },
  { name: "Chris Lee", company: "InnovateTech", score: 87, factors: ["Referred", "Active Trial", "Product Fit"] },
  { name: "Grace Kim", company: "DataFlow", score: 84, factors: ["Inbound Lead", "Attended Demo", "Budget Holder"] },
  { name: "Mike Johnson", company: "StartupIO", score: 78, factors: ["Callback Requested", "Technical Interest"] },
];

const LeadScoring = () => (
  <DashboardLayout title="Lead Scoring" subtitle="AI-powered lead prioritization">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Avg Score", v: "62" }, { l: "Hot Leads (80+)", v: "372" }, { l: "Scored Today", v: "48" }, { l: "Score Accuracy", v: "89%" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Score Distribution</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={distribution}><XAxis dataKey="range" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /><Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} /></BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Top Leads</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {topLeads.map((l, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="flex items-center justify-center h-8 w-8 rounded-full bg-primary/10 text-primary font-bold text-sm">{l.score}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{l.name} · {l.company}</p>
                  <div className="flex gap-1 flex-wrap mt-0.5">{l.factors.map(f => <Badge key={f} variant="secondary" className="text-[10px] h-4 px-1">{f}</Badge>)}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  </DashboardLayout>
);

export default LeadScoring;
