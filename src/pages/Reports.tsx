import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Download, FileText, BarChart3, PieChart as PieIcon } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const reportTypes = [
  { name: "Weekly Call Summary", type: "Scheduled", lastRun: "Mar 3", format: "PDF", status: "Ready" },
  { name: "Campaign Performance", type: "Scheduled", lastRun: "Mar 1", format: "Excel", status: "Ready" },
  { name: "Lead Conversion Report", type: "On-demand", lastRun: "Feb 28", format: "PDF", status: "Ready" },
  { name: "Agent Efficiency", type: "Scheduled", lastRun: "Mar 2", format: "PDF", status: "Ready" },
  { name: "Monthly Revenue Impact", type: "On-demand", lastRun: "Feb 28", format: "Excel", status: "Processing" },
];

const channelData = [
  { channel: "Phone", value: 45 }, { channel: "SMS", value: 25 }, { channel: "Email", value: 20 }, { channel: "Voicemail", value: 10 },
];
const COLORS = ["hsl(var(--primary))", "hsl(var(--muted-foreground))", "hsl(var(--accent-foreground))", "hsl(var(--destructive))"];

const Reports = () => (
  <DashboardLayout title="Reports" subtitle="Custom reporting and insights" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Report</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[{ l: "Saved Reports", v: "5" }, { l: "Scheduled", v: "3" }, { l: "Generated Today", v: "2" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Channel Distribution</CardTitle></CardHeader>
          <CardContent className="flex justify-center">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart><Pie data={channelData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ channel, percent }) => `${channel} ${(percent * 100).toFixed(0)}%`}>{channelData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}</Pie><Tooltip /></PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Saved Reports</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {reportTypes.map(r => (
              <div key={r.name} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50">
                <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{r.name}</p>
                  <div className="flex gap-2 mt-0.5"><Badge variant="secondary" className="text-[10px]">{r.type}</Badge><Badge variant="secondary" className="text-[10px]">{r.format}</Badge><span className="text-[10px] text-muted-foreground">Last: {r.lastRun}</span></div>
                </div>
                <Button size="sm" variant="ghost"><Download className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  </DashboardLayout>
);

export default Reports;
