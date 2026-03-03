import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { format, startOfWeek, addDays, isSameDay } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";

const typeColor: Record<string, string> = {
  call: "bg-primary/10 text-primary border-l-2 border-primary",
  followup: "bg-yellow-500/10 text-yellow-700 border-l-2 border-yellow-500",
  demo: "bg-green-500/10 text-green-700 border-l-2 border-green-500",
  meeting: "bg-purple-500/10 text-purple-700 border-l-2 border-purple-500",
};
const eventTypes = ["call", "followup", "demo", "meeting"];

const CalendarPage = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("call");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");

  const { data: events } = useQuery({
    queryKey: ["calendar-events", weekStart.toISOString()],
    queryFn: async () => {
      const weekEnd = addDays(weekStart, 7);
      const { data, error } = await supabase.from("calendar_events").select("*, leads(first_name, last_name)").gte("start_time", weekStart.toISOString()).lt("start_time", weekEnd.toISOString()).order("start_time");
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("calendar_events").insert({ title, event_type: eventType, start_time: startTime, end_time: endTime || null, user_id: user!.id });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["calendar-events"] }); closeDialog(); toast.success("Event created"); },
    onError: (e: any) => toast.error(e.message),
  });

  const closeDialog = () => { setOpen(false); setTitle(""); setEventType("call"); setStartTime(""); setEndTime(""); };

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const hours = Array.from({ length: 10 }, (_, i) => i + 8);
  const allEvents = events || [];
  const todayEvents = allEvents.filter(e => isSameDay(new Date(e.start_time), new Date())).length;
  const callEvents = allEvents.filter(e => e.event_type === "call").length;

  return (
    <DashboardLayout title="Calendar" subtitle="Schedule and manage appointments" actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />New Event</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Today's Events", v: String(todayEvents) }, { l: "Calls Scheduled", v: String(callEvents) }, { l: "This Week", v: String(allEvents.length) }, { l: "Types", v: String(new Set(allEvents.map(e => e.event_type)).size) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setWeekStart(prev => addDays(prev, -7))}><ChevronLeft className="h-4 w-4" /></Button>
              <CardTitle className="text-sm">{format(weekStart, "MMM d")} – {format(addDays(weekStart, 6), "MMM d, yyyy")}</CardTitle>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setWeekStart(prev => addDays(prev, 7))}><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-8 text-xs">
              <div className="p-1" />
              {days.map(d => <div key={d.toISOString()} className="p-2 text-center font-medium text-muted-foreground border-b">{format(d, "EEE d")}</div>)}
              {hours.map(h => (
                <div key={h} className="contents">
                  <div className="p-2 text-right text-muted-foreground border-r pr-2">{h}:00</div>
                  {days.map(d => {
                    const ev = allEvents.find((e: any) => isSameDay(new Date(e.start_time), d) && new Date(e.start_time).getHours() === h);
                    return <div key={`${d.toISOString()}-${h}`} className="p-1 border-b border-r min-h-[2.5rem]">
                      {ev && <div className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${typeColor[ev.event_type || "call"] || typeColor.call}`}>{ev.title}</div>}
                    </div>;
                  })}
                </div>
              ))}
            </div>
            {allEvents.length === 0 && <p className="text-sm text-muted-foreground text-center py-4 mt-2">No events this week</p>}
          </CardContent>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Event</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Title</Label><Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Event title" /></div>
            <div className="space-y-2"><Label>Type</Label>
              <Select value={eventType} onValueChange={setEventType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{eventTypes.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-2"><Label>Start Time</Label><Input type="datetime-local" value={startTime} onChange={e => setStartTime(e.target.value)} /></div>
            <div className="space-y-2"><Label>End Time (optional)</Label><Input type="datetime-local" value={endTime} onChange={e => setEndTime(e.target.value)} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={() => save.mutate()} disabled={!title.trim() || !startTime || save.isPending}>Create</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default CalendarPage;