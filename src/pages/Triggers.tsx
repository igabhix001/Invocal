import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Plus, Zap, Settings } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

const Triggers = () => {
  const { data: triggers } = useQuery({
    queryKey: ["triggers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("triggers").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const allTriggers = triggers || [];
  const activeCount = allTriggers.filter(t => t.is_active).length;
  const totalFires = allTriggers.reduce((s, t) => s + (t.fires_count || 0), 0);

  return (
    <DashboardLayout title="Triggers" subtitle="Event-based automation rules" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Trigger</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Total Triggers", v: String(allTriggers.length) }, { l: "Active", v: String(activeCount) }, { l: "Total Fires", v: String(totalFires) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        {allTriggers.length > 0 ? (
          <div className="space-y-3">
            {allTriggers.map(t => (
              <Card key={t.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="h-10 w-10 rounded-lg bg-yellow-500/10 flex items-center justify-center shrink-0"><Zap className="h-5 w-5 text-yellow-600" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{t.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary" className="text-[10px] font-mono">{t.event}</Badge>
                      <span className="text-xs text-muted-foreground">→</span>
                      <span className="text-xs text-muted-foreground">{t.action}</span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>{t.fires_count} fires</span>
                      {t.last_fired_at && <><span>•</span><span>Last: {formatDistanceToNow(new Date(t.last_fired_at), { addSuffix: true })}</span></>}
                    </div>
                  </div>
                  <Switch checked={t.is_active} />
                  <Button variant="ghost" size="icon" className="h-8 w-8"><Settings className="h-4 w-4" /></Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No triggers yet</CardContent></Card>}
      </div>
    </DashboardLayout>
  );
};

export default Triggers;
