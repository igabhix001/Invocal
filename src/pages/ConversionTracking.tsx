import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const ConversionTracking = () => {
  const { data: leads } = useQuery({
    queryKey: ["conversion-leads"],
    queryFn: async () => { const { data } = await supabase.from("leads").select("status, interested, reached"); return data || []; },
  });

  const allLeads = leads || [];
  const total = allLeads.length;
  const reached = allLeads.filter(l => l.reached === "Yes").length;
  const interested = allLeads.filter(l => l.interested === "Yes").length;
  const converted = allLeads.filter(l => l.status === "Converted" || l.status === "Done").length;

  const funnelData = [
    { stage: "Total Leads", count: total },
    { stage: "Reached", count: reached },
    { stage: "Interested", count: interested },
    { stage: "Converted", count: converted },
  ];

  const convRate = total > 0 ? ((converted / total) * 100).toFixed(1) : "0";

  return (
    <DashboardLayout title="Conversion Tracking" subtitle="Monitor conversion funnels">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Overall Conv. Rate", v: `${convRate}%` }, { l: "Total Leads", v: String(total) }, { l: "Reached", v: String(reached) }, { l: "Converted", v: String(converted) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Conversion Funnel</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={funnelData} layout="vertical"><XAxis type="number" tick={{ fontSize: 12 }} /><YAxis dataKey="stage" type="category" tick={{ fontSize: 12 }} width={80} /><Tooltip /><Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} /></BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Funnel Breakdown</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 overflow-auto pb-2">
              {funnelData.map((s, i) => (
                <div key={s.stage} className="flex items-center gap-2">
                  <div className="text-center px-4 py-3 bg-primary/5 rounded-lg min-w-[100px]">
                    <p className="text-lg font-bold">{s.count}</p>
                    <p className="text-xs text-muted-foreground">{s.stage}</p>
                  </div>
                  {i < funnelData.length - 1 && funnelData[i].count > 0 && (
                    <div className="text-center">
                      <p className="text-xs font-medium text-red-500">-{Math.round((1 - funnelData[i + 1].count / funnelData[i].count) * 100)}%</p>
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
