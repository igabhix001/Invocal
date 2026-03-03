import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Plus, Bot, Phone, Settings, BarChart3 } from "lucide-react";

const agents = [
  { name: "Sales Qualifier", desc: "Qualifies leads and books meetings", calls: 1245, convRate: "24%", status: true, voice: "Rachel", model: "GPT-5" },
  { name: "Appointment Setter", desc: "Schedules demos and follow-ups", calls: 890, convRate: "31%", status: true, voice: "James", model: "GPT-5" },
  { name: "Survey Agent", desc: "Conducts customer satisfaction surveys", calls: 450, convRate: "67%", status: false, voice: "Emma", model: "Gemini 2.5" },
  { name: "Re-engagement Bot", desc: "Reconnects with dormant leads", calls: 320, convRate: "12%", status: true, voice: "Michael", model: "GPT-5" },
];

const AiAgents = () => (
  <DashboardLayout title="AI Agents" subtitle="Configure AI calling agents" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Agent</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Total Agents", v: "4" }, { l: "Active", v: "3" }, { l: "Total Calls", v: "2,905" }, { l: "Avg Conversion", v: "22%" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {agents.map(a => (
          <Card key={a.name} className="hover:shadow-md transition-shadow">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center"><Bot className="h-5 w-5 text-primary" /></div>
                  <div><p className="font-medium">{a.name}</p><p className="text-xs text-muted-foreground">{a.desc}</p></div>
                </div>
                <Switch checked={a.status} />
              </div>
              <div className="flex gap-2 flex-wrap">
                <Badge variant="secondary" className="text-xs">Voice: {a.voice}</Badge>
                <Badge variant="secondary" className="text-xs">Model: {a.model}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-muted-foreground" /><span>{a.calls} calls</span></div>
                <div className="flex items-center gap-2"><BarChart3 className="h-3.5 w-3.5 text-muted-foreground" /><span>{a.convRate} conversion</span></div>
              </div>
              <Button size="sm" variant="outline" className="w-full"><Settings className="h-3.5 w-3.5 mr-1" />Configure</Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </DashboardLayout>
);

export default AiAgents;
