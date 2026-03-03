import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { Plus, Download, FileText } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const COLORS = ["hsl(var(--primary))", "hsl(var(--muted-foreground))", "hsl(var(--accent-foreground))", "hsl(var(--destructive))"];

const Reports = () => {
  const { data: leads } = useQuery({ queryKey: ["reports-leads"], queryFn: async () => { const { data } = await supabase.from("leads").select("status, interested, reached"); return data || []; } });
  const { data: calls } = useQuery({ queryKey: ["reports-calls"], queryFn: async () => { const { data } = await supabase.from("calls").select("detected_intent, duration_seconds"); return data || []; } });

  const statusMap: Record<string, number> = {};
  (leads || []).forEach(l => { statusMap[l.status] = (statusMap[l.status] || 0) + 1; });
  const statusData = Object.entries(statusMap).map(([name, value]) => ({ name, value }));

  const intentMap: Record<string, number> = {};
  (calls || []).forEach(c => { const i = c.detected_intent || "unknown"; intentMap[i] = (intentMap[i] || 0) + 1; });
  const intentData = Object.entries(intentMap).map(([name, value]) => ({ name, value }));

  const totalLeads = (leads || []).length;
  const totalCalls = (calls || []).length;
  const avgDur = totalCalls ? Math.round((calls || []).reduce((s, c) => s + (c.duration_seconds || 0), 0) / totalCalls) : 0;

  return (
    <DashboardLayout title="Reports" subtitle="Custom reporting and insights" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Report</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Total Leads", v: String(totalLeads) }, { l: "Total Calls", v: String(totalCalls) }, { l: "Avg Duration", v: `${Math.floor(avgDur / 60)}:${String(avgDur % 60).padStart(2, "0")}` }, { l: "Interested", v: String((leads || []).filter(l => l.interested === "Yes").length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Lead Status Distribution</CardTitle></CardHeader>
            <CardContent className="flex justify-center">
              {statusData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}><PieChart><Pie data={statusData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ name, percent }) => `${name.substring(0, 15)} ${(percent * 100).toFixed(0)}%`}>{statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer>
              ) : <p className="text-sm text-muted-foreground py-16">No data</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Call Intent Distribution</CardTitle></CardHeader>
            <CardContent className="flex justify-center">
              {intentData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}><PieChart><Pie data={intentData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ name, percent }) => `${name.substring(0, 12)} ${(percent * 100).toFixed(0)}%`}>{intentData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer>
              ) : <p className="text-sm text-muted-foreground py-16">No data</p>}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Reports;
