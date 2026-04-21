import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Clock, Phone, CheckCircle, Plus, Bell, CalendarIcon, Loader2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, isPast, isToday } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useOrgId } from "@/hooks/useOrgId";

const FollowUps = () => {
  const { user } = useAuth();
  const { orgId } = useOrgId();
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderDate, setReminderDate] = useState<Date>();
  const [reminderTime, setReminderTime] = useState("09:00");
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [leadSearch, setLeadSearch] = useState("");

  const { data: leads } = useQuery({
    queryKey: ["follow-ups"],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("*").not("follow_up", "is", null).not("follow_up", "eq", "").order("follow_up");
      if (error) throw error;
      return data;
    },
  });

  const { data: reminders } = useQuery({
    queryKey: ["reminders"],
    queryFn: async () => {
      const { data, error } = await supabase.from("reminders").select("*, leads(first_name, last_name)").order("remind_at");
      if (error) throw error;
      return data;
    },
  });

  const { data: searchLeads } = useQuery({
    queryKey: ["leads-search-reminder", leadSearch],
    queryFn: async () => {
      let q = supabase.from("leads").select("id, first_name, last_name, phone").limit(10);
      if (leadSearch) q = q.or(`first_name.ilike.%${leadSearch}%,last_name.ilike.%${leadSearch}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
    enabled: addOpen,
  });

  const createReminder = useMutation({
    mutationFn: async () => {
      if (!reminderDate || !reminderTitle.trim()) throw new Error("Missing fields");
      const [h, m] = reminderTime.split(":").map(Number);
      const remindAt = new Date(reminderDate);
      remindAt.setHours(h, m, 0, 0);

      const { error } = await supabase.from("reminders").insert({
        user_id: user!.id,
        org_id: orgId,
        lead_id: selectedLeadId || null,
        title: reminderTitle.trim(),
        remind_at: remindAt.toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reminders"] });
      setAddOpen(false);
      setReminderTitle("");
      setReminderDate(undefined);
      setSelectedLeadId("");
      toast.success("Reminder created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const toggleComplete = useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      const { error } = await supabase.from("reminders").update({ is_completed: completed }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reminders"] }),
  });

  // Browser notifications for due reminders
  useEffect(() => {
    if (!reminders || reminders.length === 0) return;
    if (!("Notification" in window)) return;

    const checkDue = () => {
      const now = new Date();
      reminders.forEach((r: any) => {
        if (r.is_completed) return;
        const remindAt = new Date(r.remind_at);
        const diff = remindAt.getTime() - now.getTime();
        if (diff > 0 && diff < 60000) {
          if (Notification.permission === "granted") {
            new Notification("Follow-Up Reminder", { body: r.title });
          } else if (Notification.permission !== "denied") {
            Notification.requestPermission();
          }
        }
      });
    };

    const interval = setInterval(checkDue, 30000);
    checkDue();
    return () => clearInterval(interval);
  }, [reminders]);

  const followUps = leads || [];
  const allReminders = reminders || [];
  const completed = followUps.filter((l) => l.status === "Completed" || l.status === "Done").length;
  const pending = followUps.length - completed;
  const activeReminders = allReminders.filter((r: any) => !r.is_completed).length;

  return (
    <DashboardLayout
      title="Follow-Ups"
      subtitle="Track pending follow-ups and reminders"
      actions={<Button size="sm" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-1" />Add Reminder</Button>}
    >
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[
            { l: "Total Follow-ups", v: String(followUps.length), i: Clock },
            { l: "Pending", v: String(pending), i: Phone },
            { l: "Completed", v: String(completed), i: CheckCircle },
            { l: "Active Reminders", v: String(activeReminders), i: Bell },
          ].map((s) => (
            <Card key={s.l}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <s.i className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{s.l}</p>
                  <p className="text-xl font-bold font-display">{s.v}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Reminders section */}
        {allReminders.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Bell className="h-4 w-4" /> Scheduled Reminders
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Lead</TableHead>
                    <TableHead>Remind At</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allReminders.map((r: any) => {
                    const remindAt = new Date(r.remind_at);
                    const overdue = isPast(remindAt) && !r.is_completed;
                    const today = isToday(remindAt);
                    return (
                      <TableRow key={r.id} className={r.is_completed ? "opacity-50" : ""}>
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={r.is_completed}
                            onChange={() => toggleComplete.mutate({ id: r.id, completed: !r.is_completed })}
                            className="h-4 w-4 rounded border-input"
                          />
                        </TableCell>
                        <TableCell className={cn("font-medium", r.is_completed && "line-through")}>{r.title}</TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {r.leads ? `${r.leads.first_name} ${r.leads.last_name}` : "—"}
                        </TableCell>
                        <TableCell>
                          <span className={cn(
                            "text-sm",
                            overdue && "text-destructive font-medium",
                            today && !overdue && "text-primary font-medium"
                          )}>
                            {format(remindAt, "MMM d, h:mm a")}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={r.is_completed ? "secondary" : overdue ? "destructive" : "default"}>
                            {r.is_completed ? "Done" : overdue ? "Overdue" : "Pending"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Existing follow-ups table */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Follow-Up Tasks</CardTitle></CardHeader>
          <CardContent>
            {followUps.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Lead</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Follow-up</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Interested</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {followUps.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="font-medium">{f.first_name} {f.last_name}</TableCell>
                      <TableCell className="text-muted-foreground">{f.phone}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">{f.follow_up}</TableCell>
                      <TableCell><Badge variant="secondary">{f.status}</Badge></TableCell>
                      <TableCell>{f.interested || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">No follow-ups scheduled</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Reminder Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Reminder</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={reminderTitle} onChange={(e) => setReminderTitle(e.target.value)} placeholder="Call back John about proposal..." />
            </div>
            <div className="space-y-2">
              <Label>Link to Lead (optional)</Label>
              <Input value={leadSearch} onChange={(e) => setLeadSearch(e.target.value)} placeholder="Search leads..." />
              {searchLeads && searchLeads.length > 0 && leadSearch && (
                <div className="border rounded-md max-h-28 overflow-auto">
                  {searchLeads.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => { setSelectedLeadId(l.id); setLeadSearch(`${l.first_name} ${l.last_name}`); }}
                      className={cn(
                        "w-full text-left px-3 py-2 text-sm hover:bg-muted/50",
                        selectedLeadId === l.id && "bg-primary/10"
                      )}
                    >
                      {l.first_name} {l.last_name} · {l.phone}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !reminderDate && "text-muted-foreground")}>
                      <CalendarIcon className="h-4 w-4 mr-2" />
                      {reminderDate ? format(reminderDate, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={reminderDate}
                      onSelect={setReminderDate}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label>Time</Label>
                <Input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => createReminder.mutate()} disabled={!reminderTitle.trim() || !reminderDate || createReminder.isPending}>
              {createReminder.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Bell className="h-4 w-4 mr-1" />}
              Create Reminder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default FollowUps;
