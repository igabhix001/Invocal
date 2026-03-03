import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Plus, Phone, Clock } from "lucide-react";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hours = Array.from({ length: 10 }, (_, i) => `${i + 8}:00`);

const events = [
  { day: 0, hour: 9, title: "Call: John Smith", type: "call" },
  { day: 0, hour: 14, title: "Follow-up: Sarah C.", type: "followup" },
  { day: 1, hour: 10, title: "Demo: Acme Corp", type: "demo" },
  { day: 1, hour: 15, title: "Call: Mike J.", type: "call" },
  { day: 2, hour: 11, title: "Team Standup", type: "meeting" },
  { day: 3, hour: 9, title: "Call: Lisa Wang", type: "call" },
  { day: 3, hour: 13, title: "Follow-up: Tom B.", type: "followup" },
  { day: 4, hour: 10, title: "Call: Grace Kim", type: "call" },
  { day: 4, hour: 16, title: "Weekly Review", type: "meeting" },
];

const typeColor: Record<string, string> = {
  call: "bg-primary/10 text-primary border-l-2 border-primary",
  followup: "bg-yellow-500/10 text-yellow-700 border-l-2 border-yellow-500",
  demo: "bg-green-500/10 text-green-700 border-l-2 border-green-500",
  meeting: "bg-purple-500/10 text-purple-700 border-l-2 border-purple-500",
};

const CalendarPage = () => (
  <DashboardLayout title="Calendar" subtitle="Schedule and manage appointments" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Event</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Today's Events", v: "4" }, { l: "Calls Scheduled", v: "12" }, { l: "Follow-ups Due", v: "6" }, { l: "This Week", v: "28" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="h-7 w-7"><ChevronLeft className="h-4 w-4" /></Button>
            <CardTitle className="text-sm">March 3 – 9, 2026</CardTitle>
            <Button variant="ghost" size="icon" className="h-7 w-7"><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <div className="flex gap-1">{["call", "followup", "demo", "meeting"].map(t => <Badge key={t} variant="secondary" className={`text-[10px] ${typeColor[t]}`}>{t}</Badge>)}</div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-8 text-xs">
            <div className="p-1" />
            {days.map(d => <div key={d} className="p-2 text-center font-medium text-muted-foreground border-b">{d}</div>)}
            {hours.map((h, hi) => (
              <>
                <div key={h} className="p-2 text-right text-muted-foreground border-r pr-2">{h}</div>
                {days.map((_, di) => {
                  const ev = events.find(e => e.day === di && e.hour === hi + 8);
                  return <div key={`${di}-${hi}`} className="p-1 border-b border-r min-h-[2.5rem]">
                    {ev && <div className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${typeColor[ev.type]}`}>{ev.title}</div>}
                  </div>;
                })}
              </>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default CalendarPage;
