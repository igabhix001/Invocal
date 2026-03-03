import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Plus, Bot, Phone, Settings, BarChart3 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const AiAgents = () => {
  const { data: scripts } = useQuery({
    queryKey: ["ai-agents-scripts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("call_scripts").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: calls } = useQuery({
    queryKey: ["ai-agents-calls"],
    queryFn: async () => {
      const { data, error } = await supabase.from("calls").select("script_id, detected_intent");
      if (error) throw error;
      return data;
    },
  });

  const agents = (scripts || []).map(s => {
    const scriptCalls = (calls || []).filter(c => c.script_id === s.id);
    return {
      ...s,
      callCount: scriptCalls.length,
      convRate: scriptCalls.length > 0 ? `${Math.round((scriptCalls.filter(c => c.detected_intent === "sales_inquiry").length / scriptCalls.length) * 100)}%` : "0%",
    };
  });

  const activeCount = agents.filter(a => a.is_active).length;
  const totalCalls = agents.reduce((s, a) => s + a.callCount, 0);

  return (
    <DashboardLayout title="AI Agents" subtitle="Configure AI calling agents" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Agent</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Total Agents", v: String(agents.length) }, { l: "Active", v: String(activeCount) }, { l: "Total Calls", v: String(totalCalls) }, { l: "Scripts", v: String(agents.length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        {agents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {agents.map(a => (
              <Card key={a.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center"><Bot className="h-5 w-5 text-primary" /></div>
                      <div><p className="font-medium">{a.name}</p><p className="text-xs text-muted-foreground">{a.intent}</p></div>
                    </div>
                    <Switch checked={a.is_active} />
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <Badge variant="secondary" className="text-xs">Intent: {a.intent}</Badge>
                    {a.industry && <Badge variant="secondary" className="text-xs">Industry: {a.industry}</Badge>}
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-muted-foreground" /><span>{a.callCount} calls</span></div>
                    <div className="flex items-center gap-2"><BarChart3 className="h-3.5 w-3.5 text-muted-foreground" /><span>{a.convRate} conversion</span></div>
                  </div>
                  <Button size="sm" variant="outline" className="w-full"><Settings className="h-3.5 w-3.5 mr-1" />Configure</Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No AI agents configured yet</CardContent></Card>}
      </div>
    </DashboardLayout>
  );
};

export default AiAgents;
