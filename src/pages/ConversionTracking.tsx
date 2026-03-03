import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { Target, TrendingUp, ArrowUpRight } from "lucide-react";

const funnelData = [
  { stage: "Leads", count: 1842 }, { stage: "Contacted", count: 1245 }, { stage: "Interested", count: 620 },
  { stage: "Qualified", count: 310 }, { stage: "Proposal", count: 180 }, { stage: "Converted", count: 95 },
];

const weeklyConv = [
  { week: "W1", rate: 4.2 }, { week: "W2", rate: 4.8 }, { week: "W3", rate: 5.1 },
  { week: "W4", rate: 4.9 }, { week: "W5", rate: 5.5 }, { week: "W6", rate: 5.2 },
];

const ConversionTracking = () => (
  <DashboardLayout title="Conversion Tracking" subtitle="Monitor conversion funnels">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Overall Conv. Rate", v: "5.2%" }, { l: "Conversions MTD", v: "95" }, { l: "Pipeline Value", v: "$142K" }, { l: "Avg Deal Size", v: "$1,495" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Conversion Funnel</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={funnelData} layout="vertical"><XAxis type="number" tick={{ fontSize: 12 }} /><YAxis dataKey="stage" type="category" tick={{ fontSize: 12 }} width={80} /><Tooltip /><Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} /></BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Weekly Conversion Rate</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={weeklyConv}><XAxis dataKey="week" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} domain={[0, 8]} /><Tooltip /><Line type="monotone" dataKey="rate" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} /></LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Stage Drop-off Analysis</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 overflow-auto pb-2">
            {funnelData.map((s, i) => (
              <div key={s.stage} className="flex items-center gap-2">
                <div className="text-center px-4 py-3 bg-primary/5 rounded-lg min-w-[100px]">
                  <p className="text-lg font-bold">{s.count}</p>
                  <p className="text-xs text-muted-foreground">{s.stage}</p>
                </div>
                {i < funnelData.length - 1 && (
                  <div className="text-center">
                    <p className="text-xs font-medium text-red-500">-{Math.round((1 - funnelData[i + 1].count / s.count) * 100)}%</p>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground rotate-90 mx-auto" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default ConversionTracking;
