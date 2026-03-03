import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const LeadScoring = () => {
  const { data: leads } = useQuery({
    queryKey: ["lead-scoring"],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("*").order("ai_score", { ascending: false, nullsFirst: false });
      if (error) throw error;
      return data;
    },
  });

  const allLeads = leads || [];
  const scored = allLeads.filter(l => l.ai_score != null);
  const avgScore = scored.length ? Math.round(scored.reduce((s, l) => s + (l.ai_score || 0), 0) / scored.length) : 0;
  const hotLeads = scored.filter(l => (l.ai_score || 0) >= 80).length;

  const distribution = [
    { range: "0-20", count: scored.filter(l => (l.ai_score || 0) <= 20).length },
    { range: "21-40", count: scored.filter(l => (l.ai_score || 0) > 20 && (l.ai_score || 0) <= 40).length },
    { range: "41-60", count: scored.filter(l => (l.ai_score || 0) > 40 && (l.ai_score || 0) <= 60).length },
    { range: "61-80", count: scored.filter(l => (l.ai_score || 0) > 60 && (l.ai_score || 0) <= 80).length },
    { range: "81-100", count: scored.filter(l => (l.ai_score || 0) > 80).length },
  ];

  const topLeads = scored.slice(0, 5);

  return (
    <DashboardLayout title="Lead Scoring" subtitle="AI-powered lead prioritization">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Avg Score", v: String(avgScore) }, { l: "Hot Leads (80+)", v: String(hotLeads) }, { l: "Scored", v: String(scored.length) }, { l: "Unscored", v: String(allLeads.length - scored.length) }].map(s => (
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
              {topLeads.length > 0 ? topLeads.map(l => (
                <div key={l.id} className="flex items-center gap-3">
                  <div className="flex items-center justify-center h-8 w-8 rounded-full bg-primary/10 text-primary font-bold text-sm">{l.ai_score}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{l.first_name} {l.last_name}</p>
                    <p className="text-xs text-muted-foreground">{l.status} · {l.interested || "Unknown interest"}</p>
                  </div>
                </div>
              )) : <p className="text-sm text-muted-foreground">No scored leads yet</p>}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default LeadScoring;
