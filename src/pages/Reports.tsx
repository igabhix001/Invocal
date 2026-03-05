import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from "recharts";
import { Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import ExportButtons from "@/components/analytics/ExportButtons";

const COLORS = ["hsl(var(--primary))", "hsl(220 14% 60%)", "hsl(145 63% 42%)", "hsl(0 84% 60%)", "hsl(45 93% 47%)", "hsl(270 60% 55%)"];

const Reports = () => {
  const { data: leads } = useQuery({ queryKey: ["reports-leads"], queryFn: async () => { const { data } = await supabase.from("leads").select("*"); return data || []; } });
  const { data: calls } = useQuery({ queryKey: ["reports-calls"], queryFn: async () => { const { data } = await supabase.from("calls").select("*"); return data || []; } });

  const allLeads = leads || [];
  const allCalls = calls || [];

  const statusMap: Record<string, number> = {};
  allLeads.forEach(l => { statusMap[l.status] = (statusMap[l.status] || 0) + 1; });
  const statusData = Object.entries(statusMap).map(([name, value]) => ({ name, value }));

  const intentMap: Record<string, number> = {};
  allCalls.forEach(c => { const i = c.detected_intent || "unknown"; intentMap[i] = (intentMap[i] || 0) + 1; });
  const intentData = Object.entries(intentMap).map(([name, value]) => ({ name, value }));

  // Source breakdown
  const sourceMap: Record<string, number> = {};
  allLeads.forEach(l => { const s = l.source || "unknown"; sourceMap[s] = (sourceMap[s] || 0) + 1; });
  const sourceData = Object.entries(sourceMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

  const totalLeads = allLeads.length;
  const totalCalls = allCalls.length;
  const avgDur = totalCalls ? Math.round(allCalls.reduce((s, c) => s + (c.duration_seconds || 0), 0) / totalCalls) : 0;
  const totalCost = allCalls.reduce((s, c) => s + (c.cost || 0), 0);

  return (
    <DashboardLayout
      title="Reports"
      subtitle="Custom reporting and insights"
      actions={
        <div className="flex gap-2">
          <ExportButtons leads={allLeads} calls={allCalls} />
          <Button size="sm"><Plus className="h-4 w-4 mr-1" />New Report</Button>
        </div>
      }
    >
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
          {[
            { l: "Total Leads", v: String(totalLeads) },
            { l: "Total Calls", v: String(totalCalls) },
            { l: "Avg Duration", v: `${Math.floor(avgDur / 60)}:${String(avgDur % 60).padStart(2, "0")}` },
            { l: "Interested", v: String(allLeads.filter(l => l.interested === "Yes").length) },
            { l: "Total Cost", v: `$${totalCost.toFixed(2)}` },
          ].map(s => (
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
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Lead Source Breakdown</CardTitle></CardHeader>
          <CardContent>
            {sourceData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={sourceData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip /><Legend />
                  <Bar dataKey="value" fill="hsl(220 70% 55%)" name="Leads" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-sm text-muted-foreground text-center py-12">No data</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Reports;
