import { useMemo } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import ConversionFunnelChart from "@/components/analytics/ConversionFunnelChart";
import ExportButtons from "@/components/analytics/ExportButtons";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

const ConversionTracking = () => {
  const { data: leads } = useQuery({
    queryKey: ["conversion-leads"],
    queryFn: async () => { const { data } = await supabase.from("leads").select("*"); return data || []; },
  });
  const { data: calls } = useQuery({
    queryKey: ["conversion-calls"],
    queryFn: async () => { const { data } = await supabase.from("calls").select("*"); return data || []; },
  });

  const allLeads = useMemo(() => leads || [], [leads]);
  const allCalls = useMemo(() => calls || [], [calls]);
  const total = allLeads.length;
  const reached = allLeads.filter(l => l.reached === "Yes").length;
  const interested = allLeads.filter(l => l.interested === "Yes").length;
  const converted = allLeads.filter(l => l.status === "Converted" || l.status === "Done").length;
  const convRate = total > 0 ? ((converted / total) * 100).toFixed(1) : "0";

  // Conversion by source
  const sourceConversion = useMemo(() => {
    const map: Record<string, { total: number; converted: number }> = {};
    allLeads.forEach(l => {
      const s = l.source || "unknown";
      if (!map[s]) map[s] = { total: 0, converted: 0 };
      map[s].total++;
      if (l.status === "Converted" || l.status === "Done") map[s].converted++;
    });
    return Object.entries(map)
      .map(([source, d]) => ({ source, total: d.total, converted: d.converted, rate: d.total > 0 ? parseFloat(((d.converted / d.total) * 100).toFixed(1)) : 0 }))
      .sort((a, b) => b.total - a.total);
  }, [allLeads]);

  return (
    <DashboardLayout
      title="Conversion Tracking"
      subtitle="Monitor conversion funnels"
      actions={<ExportButtons leads={allLeads} calls={allCalls} />}
    >
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Overall Conv. Rate", v: `${convRate}%` }, { l: "Total Leads", v: String(total) }, { l: "Reached", v: String(reached) }, { l: "Converted", v: String(converted) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>

        <ConversionFunnelChart leads={allLeads} calls={allCalls} />

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Conversion by Source</CardTitle></CardHeader>
          <CardContent>
            {sourceConversion.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={sourceConversion}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="source" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="total" fill="hsl(220 70% 55%)" name="Total" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="converted" fill="hsl(145 63% 42%)" name="Converted" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-sm text-muted-foreground text-center py-12">No data</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Funnel Breakdown</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 overflow-auto pb-2">
              {[
                { stage: "Total Leads", count: total },
                { stage: "Reached", count: reached },
                { stage: "Interested", count: interested },
                { stage: "Converted", count: converted },
              ].map((s, i, arr) => (
                <div key={s.stage} className="flex items-center gap-2">
                  <div className="text-center px-4 py-3 bg-primary/5 rounded-lg min-w-[100px]">
                    <p className="text-lg font-bold">{s.count}</p>
                    <p className="text-xs text-muted-foreground">{s.stage}</p>
                  </div>
                  {i < arr.length - 1 && arr[i].count > 0 && (
                    <div className="text-center">
                      <p className="text-xs font-medium text-destructive">-{Math.round((1 - arr[i + 1].count / arr[i].count) * 100)}%</p>
                      <ArrowRight className="h-4 w-4 text-muted-foreground mx-auto" />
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
};

export default ConversionTracking;
