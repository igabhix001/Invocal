import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Calendar, Clock, Plus, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface CalendarTabProps {
  leadId: string;
}

interface CalEvent {
  id: string;
  title: string;
  start_time: string;
  end_time: string | null;
  event_type: string | null;
  notes: string | null;
}

const CalendarTab = ({ leadId }: CalendarTabProps) => {
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");

  const fetchEvents = async () => {
    const { data } = await supabase
      .from("calendar_events")
      .select("id, title, start_time, end_time, event_type, notes")
      .eq("lead_id", leadId)
      .order("start_time", { ascending: false });
    setEvents(data || []);
    setLoading(false);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchEvents(); }, [leadId]);

  const handleSchedule = async () => {
    if (!title.trim() || !startTime) { toast.error("Title and start time required"); return; }
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Not authenticated"); setSaving(false); return; }

    const { error } = await supabase.from("calendar_events").insert({
      lead_id: leadId,
      user_id: user.id,
      title: title.trim(),
      start_time: new Date(startTime).toISOString(),
      end_time: endTime ? new Date(endTime).toISOString() : null,
    });

    if (error) {
      toast.error("Failed to schedule");
    } else {
      toast.success("Event scheduled");
      setTitle(""); setStartTime(""); setEndTime("");
      setShowForm(false);
      await fetchEvents();
    }
    setSaving(false);
  };

  if (loading) return <div className="flex justify-center py-12"><div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-foreground">Events ({events.length})</h3>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setShowForm(!showForm)}>
          <Plus className="h-3.5 w-3.5" /> Schedule
        </Button>
      </div>

      {showForm && (
        <div className="border border-border rounded-lg p-4 space-y-3 bg-muted/30">
          <div className="space-y-1.5">
            <Label className="text-xs">Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Follow-up call" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Start</Label>
              <Input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">End</Label>
              <Input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={handleSchedule} disabled={saving} className="gap-1.5">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Calendar className="h-3.5 w-3.5" />}
              Save Event
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </div>
      )}

      {events.length === 0 && !showForm ? (
        <div className="text-center py-12 text-muted-foreground">
          <Calendar className="h-8 w-8 mx-auto mb-2 opacity-40" />
          <p>No events scheduled.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {events.map((evt) => (
            <div key={evt.id} className="border border-border rounded-lg p-3 flex items-start gap-3">
              <Clock className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">{evt.title}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(evt.start_time).toLocaleString()}
                  {evt.end_time && ` → ${new Date(evt.end_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
                </p>
                {evt.event_type && <Badge variant="secondary" className="text-[10px] mt-1">{evt.event_type}</Badge>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CalendarTab;
