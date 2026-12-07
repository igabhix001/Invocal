import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Zap, Settings, Trash2, History, CheckCircle, XCircle, Play, Loader2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { formatDistanceToNow, format } from "date-fns";

const events = [
  "lead.created", 
  "lead.updated", 
  "call.completed", 
  "call.missed", 
  "lead.converted", 
  "lead.interested",
  "appointment.booked",
  "appointment.updated",
  "appointment.cancelled",
  "appointment.completed"
];
const actions = ["Send SMS", "Send Email", "Create Follow-up", "Add Tag", "Move to List", "Notify Team"];

const Triggers = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");
  const [event, setEvent] = useState(events[0]);
  const [action, setAction] = useState(actions[0]);
  const [actionConfig, setActionConfig] = useState<Record<string, any>>({});
  const [testingId, setTestingId] = useState<string | null>(null);

  const { data: triggers } = useQuery({
    queryKey: ["triggers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("triggers").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: triggerLogs } = useQuery({
    queryKey: ["trigger-logs"],
    queryFn: async () => {
      const { data } = await supabase
        .from("trigger_logs")
        .select("*, triggers(name)")
        .order("executed_at", { ascending: false })
        .limit(50);
      return (data as any[]) || [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = { name, event, action, config: actionConfig };
      if (editing) {
        const { error } = await supabase.from("triggers").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("triggers").insert({ ...payload, user_id: user!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["triggers"] });
      closeDialog();
      toast.success(editing ? "Trigger updated" : "Trigger created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("triggers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["triggers"] });
      toast.success("Trigger deleted");
    },
  });

  const toggleActive = useMutation({
    mutationFn: async (t: any) => {
      const { error } = await supabase.from("triggers").update({ is_active: !t.is_active }).eq("id", t.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["triggers"] }),
  });

  const testTrigger = async (t: any) => {
    setTestingId(t.id);
    try {
      // Find a test lead for context
      const { data: testLead } = await supabase
        .from("leads")
        .select("id, phone, email, first_name")
        .limit(1)
        .maybeSingle();

      const { data, error } = await supabase.functions.invoke("trigger-engine", {
        body: {
          event: t.event,
          data: {
            lead_id: testLead?.id || null,
            user_id: user?.id,
            first_name: testLead?.first_name || "Test",
            phone: testLead?.phone || "+10000000000",
            email: testLead?.email || "test@example.com",
          },
        },
      });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["trigger-logs"] });
      qc.invalidateQueries({ queryKey: ["triggers"] });
      toast.success(`Fired ${data?.fired || 0} trigger(s)`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Test failed");
    }
    setTestingId(null);
  };

  const closeDialog = () => {
    setOpen(false);
    setEditing(null);
    setName("");
    setEvent(events[0]);
    setAction(actions[0]);
    setActionConfig({});
  };

  const openEdit = (t: any) => {
    setEditing(t);
    setName(t.name);
    setEvent(t.event);
    setAction(t.action);
    setActionConfig(t.config || {});
    setOpen(true);
  };

  const allTriggers = triggers || [];
  const activeCount = allTriggers.filter((t) => t.is_active).length;
  const totalFires = allTriggers.reduce((s, t) => s + (t.fires_count || 0), 0);

  return (
    <DashboardLayout
      title="Triggers"
      subtitle="Event-based automation rules"
      actions={
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-1" />
          New Trigger
        </Button>
      }
    >
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[
            { l: "Total Triggers", v: String(allTriggers.length) },
            { l: "Active", v: String(activeCount) },
            { l: "Total Fires", v: String(totalFires) },
            { l: "Recent Logs", v: String((triggerLogs || []).length) },
          ].map((s) => (
            <Card key={s.l}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{s.l}</p>
                <p className="text-2xl font-bold font-display">{s.v}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs defaultValue="triggers">
          <TabsList>
            <TabsTrigger value="triggers">Triggers</TabsTrigger>
            <TabsTrigger value="logs">
              <History className="h-3.5 w-3.5 mr-1" />
              Execution Logs
              {(triggerLogs || []).length > 0 && (
                <Badge variant="secondary" className="ml-1.5 h-5 px-1.5 text-[10px]">
                  {triggerLogs?.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="triggers">
            {allTriggers.length > 0 ? (
              <div className="space-y-3">
                {allTriggers.map((t) => (
                  <Card key={t.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className="h-10 w-10 rounded-lg bg-yellow-500/10 flex items-center justify-center shrink-0">
                        <Zap className="h-5 w-5 text-yellow-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm">{t.name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="secondary" className="text-[10px] font-mono">{t.event}</Badge>
                          <span className="text-xs text-muted-foreground">→</span>
                          <span className="text-xs text-muted-foreground">{t.action}</span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                          <span>{t.fires_count} fires</span>
                          {t.last_fired_at && (
                            <>
                              <span>•</span>
                              <span>Last: {formatDistanceToNow(new Date(t.last_fired_at), { addSuffix: true })}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => testTrigger(t)}
                        disabled={testingId === t.id}
                        title="Test trigger"
                      >
                        {testingId === t.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                      </Button>
                      <Switch checked={t.is_active ?? false} onCheckedChange={() => toggleActive.mutate(t)} />
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(t)}>
                        <Settings className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => del.mutate(t.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-8 text-center text-sm text-muted-foreground">
                  No triggers yet. Create one to automate event responses.
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="logs">
            <Card>
              <CardContent className="p-0">
                {(triggerLogs || []).length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Trigger</TableHead>
                        <TableHead>Result</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Time</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(triggerLogs || []).map((log: any) => (
                        <TableRow key={log.id}>
                          <TableCell className="font-medium text-sm">
                            {log.triggers?.name || "Unknown"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                            {log.result}
                          </TableCell>
                          <TableCell>
                            {log.success ? (
                              <div className="flex items-center gap-1 text-xs text-green-600">
                                <CheckCircle className="h-3.5 w-3.5" />
                                Success
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 text-xs text-red-600">
                                <XCircle className="h-3.5 w-3.5" />
                                Failed
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {format(new Date(log.executed_at), "MMM d, HH:mm:ss")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No execution logs yet. Triggers will log here when they fire.
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Trigger" : "New Trigger"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Trigger name" />
            </div>
            <div className="space-y-2">
              <Label>Event</Label>
              <Select value={event} onValueChange={setEvent}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{events.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Action</Label>
              <Select value={action} onValueChange={setAction}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{actions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            {/* Dynamic Action Config Fields */}
            {action === "Send SMS" && (
              <div className="space-y-2">
                <Label>SMS Message</Label>
                <Textarea
                  value={actionConfig.message || ""}
                  onChange={(e) => setActionConfig({ ...actionConfig, message: e.target.value })}
                  placeholder="Enter SMS text template..."
                />
              </div>
            )}

            {action === "Send Email" && (
              <>
                <div className="space-y-2">
                  <Label>Email Subject</Label>
                  <Input
                    value={actionConfig.subject || ""}
                    onChange={(e) => setActionConfig({ ...actionConfig, subject: e.target.value })}
                    placeholder="Subject line"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email Body</Label>
                  <Textarea
                    value={actionConfig.body || ""}
                    onChange={(e) => setActionConfig({ ...actionConfig, body: e.target.value })}
                    placeholder="Email content..."
                  />
                </div>
              </>
            )}

            {action === "Add Tag" && (
              <div className="space-y-2">
                <Label>Tag Name</Label>
                <Input
                  value={actionConfig.tag || ""}
                  onChange={(e) => setActionConfig({ ...actionConfig, tag: e.target.value })}
                  placeholder="e.g. FollowUpRequired"
                />
              </div>
            )}

            {action === "Create Follow-up" && (
              <div className="space-y-2">
                <Label>Reminder Title</Label>
                <Input
                  value={actionConfig.title || ""}
                  onChange={(e) => setActionConfig({ ...actionConfig, title: e.target.value })}
                  placeholder="e.g. Call lead back tomorrow"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>Cancel</Button>
            <Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>
              {editing ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Triggers;
