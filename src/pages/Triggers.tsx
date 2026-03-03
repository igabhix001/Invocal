import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Plus, Zap, Settings } from "lucide-react";

const triggers = [
  { name: "Score Above 80", event: "lead.scored", action: "Move to priority queue", status: true, fires: 372, lastFired: "2 min ago" },
  { name: "Call Failed 3x", event: "call.failed", action: "Add to DNC list", status: true, fires: 45, lastFired: "1 hr ago" },
  { name: "Voicemail Detected", event: "call.voicemail", action: "Drop voicemail template", status: true, fires: 890, lastFired: "5 min ago" },
  { name: "Meeting Booked", event: "calendar.created", action: "Send confirmation email + SMS", status: true, fires: 560, lastFired: "30 min ago" },
  { name: "Lead Inactive 14d", event: "lead.inactive", action: "Queue re-engagement call", status: false, fires: 120, lastFired: "Yesterday" },
  { name: "Positive Sentiment", event: "call.sentiment_high", action: "Notify sales manager", status: true, fires: 210, lastFired: "15 min ago" },
  { name: "New CSV Import", event: "import.completed", action: "Score all + assign to campaign", status: true, fires: 28, lastFired: "Today" },
];

const Triggers = () => (
  <DashboardLayout title="Triggers" subtitle="Event-based automation rules" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Trigger</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[{ l: "Total Triggers", v: "7" }, { l: "Active", v: "6" }, { l: "Fired Today", v: "142" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="space-y-3">
        {triggers.map(t => (
          <Card key={t.name} className="hover:shadow-md transition-shadow">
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
                  <span>{t.fires} fires</span><span>•</span><span>Last: {t.lastFired}</span>
                </div>
              </div>
              <Switch checked={t.status} />
              <Button variant="ghost" size="icon" className="h-8 w-8"><Settings className="h-4 w-4" /></Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </DashboardLayout>
);

export default Triggers;
