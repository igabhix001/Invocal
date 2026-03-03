import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Plus, GitBranch, Settings } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const Workflows = () => {
  const { data: workflows } = useQuery({
    queryKey: ["workflows"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workflows").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const allWorkflows = workflows || [];
  const activeCount = allWorkflows.filter(w => w.is_active).length;
  const totalRuns = allWorkflows.reduce((s, w) => s + (w.runs_count || 0), 0);
  const avgSuccess = allWorkflows.length ? (allWorkflows.reduce((s, w) => s + Number(w.success_rate || 0), 0) / allWorkflows.length).toFixed(0) : "0";

  return (
    <DashboardLayout title="Workflows" subtitle="Automate multi-step processes" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Workflow</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Workflows", v: String(allWorkflows.length) }, { l: "Active", v: String(activeCount) }, { l: "Total Runs", v: String(totalRuns) }, { l: "Avg Success", v: `${avgSuccess}%` }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        {allWorkflows.length > 0 ? (
          <div className="space-y-3">
            {allWorkflows.map(w => (
              <Card key={w.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><GitBranch className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2"><p className="font-medium text-sm">{w.name}</p><Badge variant="secondary" className="text-[10px]">{w.steps} steps</Badge></div>
                    {w.description && <p className="text-xs text-muted-foreground mt-0.5">{w.description}</p>}
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>Trigger: {w.trigger_event || "Manual"}</span><span>•</span><span>{w.runs_count} runs</span><span>•</span><span>{Number(w.success_rate || 0).toFixed(0)}% success</span>
                    </div>
                  </div>
                  <Switch checked={w.is_active} />
                  <Button variant="ghost" size="icon" className="h-8 w-8"><Settings className="h-4 w-4" /></Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No workflows yet. Create one to automate your processes.</CardContent></Card>}
      </div>
    </DashboardLayout>
  );
};

export default Workflows;
