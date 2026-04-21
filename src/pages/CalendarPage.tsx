import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChevronLeft, ChevronRight, Plus, Settings, Clock, Link as LinkIcon, Copy, Edit, Trash2, MoreVertical } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useOrgId } from "@/hooks/useOrgId";
import { format, startOfWeek, addDays, isSameDay } from "date-fns";
import { toast } from "sonner";

const typeColor: Record<string, string> = {
  call: "bg-primary/10 text-primary border-l-2 border-primary",
  followup: "bg-yellow-500/10 text-yellow-700 border-l-2 border-yellow-500",
  demo: "bg-green-500/10 text-green-700 border-l-2 border-green-500",
  meeting: "bg-purple-500/10 text-purple-700 border-l-2 border-purple-500",
};
const eventTypes = ["call", "followup", "demo", "meeting"];
const DAYS_OF_WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const CalendarPage = () => {
  const { user } = useAuth();
  const { orgId } = useOrgId();
  const navigate = useNavigate();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("call");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [events, setEvents] = useState<any[]>([]);
  const [showAvailability, setShowAvailability] = useState(false);
  const [availability, setAvailability] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [editingEvent, setEditingEvent] = useState<any>(null);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [showEventDetails, setShowEventDetails] = useState(false);

  const fetchEvents = useCallback(async () => {
    if (!user) return;
    const weekEnd = addDays(weekStart, 7);
    const { data, error } = await supabase
      .from("calendar_events")
      .select("*")
      .gte("start_time", weekStart.toISOString())
      .lt("start_time", weekEnd.toISOString())
      .order("start_time");
    if (!error) setEvents(data || []);
  }, [user, weekStart]);

  const fetchAvailability = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("availability_schedules")
      .select("*")
      .eq("user_id", user.id)
      .order("day_of_week");

    if (data && data.length > 0) {
      setAvailability(data);
    } else {
      // Initialize defaults Mon-Fri 9-5
      const defaults = [1, 2, 3, 4, 5].map(d => ({
        day_of_week: d,
        start_time: "09:00",
        end_time: "17:00",
        is_available: true,
      }));
      // Add weekend as unavailable
      [0, 6].forEach(d => defaults.push({ day_of_week: d, start_time: "09:00", end_time: "17:00", is_available: false }));
      defaults.sort((a, b) => a.day_of_week - b.day_of_week);
      setAvailability(defaults);
    }
  }, [user]);

  useEffect(() => { fetchEvents(); }, [fetchEvents]);
  useEffect(() => { fetchAvailability(); }, [fetchAvailability]);

  const saveEvent = async () => {
    if (!user || !title.trim() || !startTime) return;
    setSaving(true);
    
    if (editingEvent) {
      // Update existing event
      const { error } = await supabase
        .from("calendar_events")
        .update({
          title,
          event_type: eventType,
          start_time: startTime,
          end_time: endTime || null,
        })
        .eq("id", editingEvent.id);
      
      setSaving(false);
      if (error) { toast.error(error.message); return; }
      
      await supabase.from("audit_logs").insert({
        user_id: user.id,
        action: `Updated calendar event: "${title}" (${eventType})`,
        target: editingEvent.id,
        level: "info",
      });
      
      toast.success("Event updated");
    } else {
      // Create new event
      const { data: evt, error } = await supabase.from("calendar_events").insert({
        title, event_type: eventType, start_time: startTime, end_time: endTime || null, user_id: user.id, org_id: orgId,
      }).select("id").single();
      
      setSaving(false);
      if (error) { toast.error(error.message); return; }
      
      await supabase.from("audit_logs").insert({
        user_id: user.id,
        action: `Created calendar event: "${title}" (${eventType}) at ${new Date(startTime).toLocaleString()}`,
        target: evt?.id || null,
        level: "info",
      });
      
      toast.success("Event created");
    }
    
    closeDialog();
    fetchEvents();
  };

  const saveAvailability = async () => {
    if (!user) return;
    setSaving(true);
    const rows = availability.map(a => ({
      user_id: user.id,
      day_of_week: a.day_of_week,
      start_time: a.start_time,
      end_time: a.end_time,
      is_available: a.is_available,
    }));

    // Upsert all days
    const { error } = await supabase
      .from("availability_schedules")
      .upsert(rows, { onConflict: "user_id,day_of_week" });

    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Availability saved");
    setShowAvailability(false);
  };

  const updateAvailDay = (dayOfWeek: number, field: string, value: any) => {
    setAvailability(prev => prev.map(a =>
      a.day_of_week === dayOfWeek ? { ...a, [field]: value } : a
    ));
  };

  const closeDialog = () => { 
    setOpen(false); 
    setTitle(""); 
    setEventType("call"); 
    setStartTime(""); 
    setEndTime(""); 
    setEditingEvent(null);
  };

  const editEvent = (event: any) => {
    setEditingEvent(event);
    setTitle(event.title);
    setEventType(event.event_type || "call");
    setStartTime(format(new Date(event.start_time), "yyyy-MM-dd'T'HH:mm"));
    setEndTime(event.end_time ? format(new Date(event.end_time), "yyyy-MM-dd'T'HH:mm") : "");
    setOpen(true);
  };

  const deleteEvent = async (eventId: string) => {
    if (!confirm("Are you sure you want to delete this event?")) return;
    
    const { error } = await supabase
      .from("calendar_events")
      .delete()
      .eq("id", eventId);
    
    if (error) {
      toast.error(error.message);
      return;
    }
    
    await supabase.from("audit_logs").insert({
      user_id: user?.id,
      action: `Deleted calendar event`,
      target: eventId,
      level: "info",
    });
    
    toast.success("Event deleted");
    setShowEventDetails(false);
    fetchEvents();
  };

  const viewEventDetails = (event: any) => {
    setSelectedEvent(event);
    setShowEventDetails(true);
  };

  const bookingUrl = user ? `${window.location.origin}/book/${user.id}` : "";
  const copyBookingLink = () => {
    navigator.clipboard.writeText(bookingUrl);
    toast.success("Booking link copied!");
  };

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const hours = Array.from({ length: 10 }, (_, i) => i + 8);
  const todayEvents = events.filter(e => isSameDay(new Date(e.start_time), new Date())).length;
  const callEvents = events.filter(e => e.event_type === "call").length;
  const bookingEvents = events.filter(e => e.is_booking).length;

  const headerActions = (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" className="gap-1.5" onClick={copyBookingLink}>
        <Copy className="h-4 w-4" />
        Copy Booking Link
      </Button>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowAvailability(true)}>
        <Clock className="h-4 w-4" />
        Availability
      </Button>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4 mr-1" />New Event
      </Button>
    </div>
  );

  return (
    <DashboardLayout title="Calendar" subtitle="Schedule and manage appointments" actions={headerActions}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[
            { l: "Today's Events", v: String(todayEvents) },
            { l: "Calls Scheduled", v: String(callEvents) },
            { l: "This Week", v: String(events.length) },
            { l: "Bookings", v: String(bookingEvents) },
          ].map(s => (
            <Card key={s.l}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{s.l}</p>
                <p className="text-2xl font-bold">{s.v}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Booking link banner */}
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <LinkIcon className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm font-medium">Public Booking Page</p>
                <p className="text-xs text-muted-foreground">Share this link so leads can self-book 30-min appointments</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <code className="text-xs bg-background px-2 py-1 rounded border max-w-[300px] truncate">{bookingUrl}</code>
              <Button variant="outline" size="sm" onClick={copyBookingLink}>Copy</Button>
            </div>
          </CardContent>
        </Card>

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
              {days.map(d => (
                <div key={d.toISOString()} className="p-2 text-center font-medium text-muted-foreground border-b">{format(d, "EEE d")}</div>
              ))}
              {hours.map(h => (
                <div key={h} className="contents">
                  <div className="p-2 text-right text-muted-foreground border-r pr-2">{h}:00</div>
                  {days.map(d => {
                    const dayEvents = events.filter((e: any) => isSameDay(new Date(e.start_time), d) && new Date(e.start_time).getHours() === h);
                    return (
                      <div key={`${d.toISOString()}-${h}`} className="p-1 border-b border-r min-h-[2.5rem]">
                        {dayEvents.map((ev: any) => (
                          <div 
                            key={ev.id} 
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium mb-0.5 cursor-pointer hover:opacity-80 transition-opacity ${typeColor[ev.event_type || "call"] || typeColor.call}`}
                            onClick={() => viewEventDetails(ev)}
                          >
                            {ev.title}
                            {ev.is_booking && <Badge variant="outline" className="ml-1 text-[8px] px-1 py-0">Booked</Badge>}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            {events.length === 0 && <p className="text-sm text-muted-foreground text-center py-4 mt-2">No events this week</p>}
          </CardContent>
        </Card>
      </div>

      {/* Event Details Dialog */}
      <Dialog open={showEventDetails} onOpenChange={setShowEventDetails}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedEvent?.title}</DialogTitle>
          </DialogHeader>
          {selectedEvent && (
            <div className="space-y-4 py-2">
              <div>
                <Label className="text-xs text-muted-foreground">Type</Label>
                <p className="text-sm font-medium capitalize">{selectedEvent.event_type}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Start Time</Label>
                <p className="text-sm font-medium">{format(new Date(selectedEvent.start_time), "PPp")}</p>
              </div>
              {selectedEvent.end_time && (
                <div>
                  <Label className="text-xs text-muted-foreground">End Time</Label>
                  <p className="text-sm font-medium">{format(new Date(selectedEvent.end_time), "PPp")}</p>
                </div>
              )}
              {selectedEvent.is_booking && (
                <Badge variant="secondary">Booked via AI Agent</Badge>
              )}
              {selectedEvent.lead_id && (
                <div>
                  <Label className="text-xs text-muted-foreground">Lead</Label>
                  <Button 
                    variant="link" 
                    className="h-auto p-0 text-sm"
                    onClick={() => navigate(`/leads/${selectedEvent.lead_id}`)}
                  >
                    View Lead Details
                  </Button>
                </div>
              )}
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setShowEventDetails(false);
                editEvent(selectedEvent);
              }}
            >
              <Edit className="h-4 w-4 mr-1" />
              Edit
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => deleteEvent(selectedEvent?.id)}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New/Edit Event Dialog */}
      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingEvent ? "Edit Event" : "New Event"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Title</Label><Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Event title" /></div>
            <div className="space-y-2"><Label>Type</Label>
              <Select value={eventType} onValueChange={setEventType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{eventTypes.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-2"><Label>Start Time</Label><Input type="datetime-local" value={startTime} onChange={e => setStartTime(e.target.value)} /></div>
            <div className="space-y-2"><Label>End Time (optional)</Label><Input type="datetime-local" value={endTime} onChange={e => setEndTime(e.target.value)} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={saveEvent} disabled={!title.trim() || !startTime || saving}>{saving ? (editingEvent ? "Updating..." : "Creating...") : (editingEvent ? "Update" : "Create")}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Availability Settings Dialog */}
      <Dialog open={showAvailability} onOpenChange={setShowAvailability}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Set Your Availability</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Configure when you're available for bookings. The AI agent and booking page will use these hours.</p>
          <div className="space-y-3 max-h-[400px] overflow-auto">
            {DAYS_OF_WEEK.map((dayName, idx) => {
              const day = availability.find(a => a.day_of_week === idx);
              return (
                <div key={idx} className="flex items-center gap-3">
                  <Switch
                    checked={day?.is_available ?? false}
                    onCheckedChange={(v) => updateAvailDay(idx, "is_available", v)}
                  />
                  <span className="w-24 text-sm font-medium">{dayName}</span>
                  {day?.is_available ? (
                    <div className="flex items-center gap-2">
                      <Input
                        type="time"
                        className="w-28 h-8"
                        value={day?.start_time || "09:00"}
                        onChange={e => updateAvailDay(idx, "start_time", e.target.value)}
                      />
                      <span className="text-muted-foreground">–</span>
                      <Input
                        type="time"
                        className="w-28 h-8"
                        value={day?.end_time || "17:00"}
                        onChange={e => updateAvailDay(idx, "end_time", e.target.value)}
                      />
                    </div>
                  ) : (
                    <span className="text-sm text-muted-foreground">Unavailable</span>
                  )}
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAvailability(false)}>Cancel</Button>
            <Button onClick={saveAvailability} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default CalendarPage;
