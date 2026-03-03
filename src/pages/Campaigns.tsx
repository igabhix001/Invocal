import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Play, Pause } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const statusColor: Record<string, string> = {
  Active: "bg-green-500/10 text-green-600", Paused: "bg-yellow-500/10 text-yellow-600",
  Completed: "bg-primary/10 text-primary", Draft: "bg-muted text-muted-foreground",
};

const Campaigns = () => {
  const { data: campaigns } = useQuery({
    queryKey: ["campaigns"],
    queryFn: async () => {
      const { data, error } = await supabase.from("campaigns").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: campaignLeads } = useQuery({
    queryKey: ["campaign-leads"],
    queryFn: async () => {
      const { data, error } = await supabase.from("campaign_leads").select("*");
      if (error) throw error;
      return data;
    },
  });

  const enriched = campaigns?.map((c) => {
    const cls = campaignLeads?.filter((cl) => cl.campaign_id === c.id) || [];
    const totalLeads = cls.length;
    const called = cls.filter((cl) => cl.called).length;
    const converted = cls.filter((cl) => cl.converted).length;
    const progress = totalLeads > 0 ? Math.round((called / totalLeads) * 100) : 0;
    return { ...c, totalLeads, called, converted, progress };
  }) || [];

  const active = enriched.filter((c) => c.status === "Active").length;
  const totalLeads = enriched.reduce((s, c) => s + c.totalLeads, 0);
  const totalConverted = enriched.reduce((s, c) => s + c.converted, 0);
  const overallConv = totalLeads > 0 ? ((totalConverted / totalLeads) * 100).toFixed(1) : "0";

  return (
    <DashboardLayout title="Campaigns" subtitle="Manage calling campaigns" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Campaign</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Total Campaigns", v: String(enriched.length) }, { l: "Active", v: String(active) }, { l: "Total Leads", v: String(totalLeads) }, { l: "Overall Conversion", v: `${overallConv}%` }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">All Campaigns</CardTitle></CardHeader>
          <CardContent>
            {enriched.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Campaign</TableHead><TableHead>Status</TableHead><TableHead>Leads</TableHead><TableHead>Called</TableHead><TableHead>Converted</TableHead><TableHead>Progress</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {enriched.map(c => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell><Badge variant="secondary" className={statusColor[c.status] || ""}>{c.status}</Badge></TableCell>
                      <TableCell>{c.totalLeads}</TableCell><TableCell>{c.called}</TableCell><TableCell>{c.converted}</TableCell>
                      <TableCell><div className="flex items-center gap-2"><Progress value={c.progress} className="w-20 h-2" /><span className="text-xs text-muted-foreground">{c.progress}%</span></div></TableCell>
                      <TableCell><Button variant="ghost" size="icon" className="h-8 w-8">{c.status === "Active" ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No campaigns yet. Create one to get started.</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Campaigns;
