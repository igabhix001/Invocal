import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Trash2, Play, Pause, Clock, MessageSquare, GripVertical } from "lucide-react";
import { toast } from "sonner";

interface SequenceStep {
  id?: string;
  step_order: number;
  delay_minutes: number;
  message_body: string;
}

export function SmsSequenceBuilder() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [triggerEvent, setTriggerEvent] = useState("manual");
  const [steps, setSteps] = useState<SequenceStep[]>([]);
  const [saving, setSaving] = useState(false);

  const { data: sequences } = useQuery({
    queryKey: ["sms-sequences"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sms_sequences")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const resetForm = () => {
    setName("");
    setDescription("");
    setTriggerEvent("manual");
    setSteps([]);
    setEditId(null);
  };

  const openEdit = async (seq: any) => {
    setEditId(seq.id);
    setName(seq.name);
    setDescription(seq.description || "");
    setTriggerEvent(seq.trigger_event || "manual");

    const { data: stepData } = await supabase
      .from("sms_sequence_steps")
      .select("*")
      .eq("sequence_id", seq.id)
      .order("step_order");

    setSteps((stepData || []).map((s: any) => ({
      id: s.id,
      step_order: s.step_order,
      delay_minutes: s.delay_minutes,
      message_body: s.message_body,
    })));
    setCreateOpen(true);
  };

  const addStep = () => {
    setSteps([...steps, {
      step_order: steps.length,
      delay_minutes: steps.length === 0 ? 0 : 60,
      message_body: "",
    }]);
  };

  const removeStep = (idx: number) => {
    setSteps(steps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, step_order: i })));
  };

  const updateStep = (idx: number, field: string, value: any) => {
    setSteps(steps.map((s, i) => i === idx ? { ...s, [field]: value } : s));
  };

  const handleSave = async () => {
    if (!name.trim() || steps.length === 0 || !user) return;
    setSaving(true);

    try {
      let seqId = editId;

      if (editId) {
        await supabase.from("sms_sequences").update({
          name: name.trim(),
          description: description.trim(),
          trigger_event: triggerEvent,
        }).eq("id", editId);

        // Delete old steps, re-insert
        await supabase.from("sms_sequence_steps").delete().eq("sequence_id", editId);
      } else {
        const { data, error } = await supabase.from("sms_sequences").insert({
          name: name.trim(),
          description: description.trim(),
          trigger_event: triggerEvent,
          user_id: user.id,
        }).select().single();
        if (error) throw error;
        seqId = data.id;
      }

      // Insert steps
      const stepInserts = steps.map((s, i) => ({
        sequence_id: seqId!,
        step_order: i,
        delay_minutes: s.delay_minutes,
        message_body: s.message_body,
      }));

      if (stepInserts.length > 0) {
        const { error: stepErr } = await supabase.from("sms_sequence_steps").insert(stepInserts);
        if (stepErr) throw stepErr;
      }

      toast.success(editId ? "Sequence updated" : "Sequence created");
      resetForm();
      setCreateOpen(false);
      qc.invalidateQueries({ queryKey: ["sms-sequences"] });
    } catch (e: any) {
      toast.error(e.message || "Failed to save");
    }
    setSaving(false);
  };

  const toggleActive = async (seq: any) => {
    await supabase.from("sms_sequences").update({ is_active: !seq.is_active }).eq("id", seq.id);
    qc.invalidateQueries({ queryKey: ["sms-sequences"] });
    toast.success(seq.is_active ? "Sequence paused" : "Sequence activated");
  };

  const deleteSequence = async (id: string) => {
    await supabase.from("sms_sequences").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["sms-sequences"] });
    toast.success("Sequence deleted");
  };

  const formatDelay = (mins: number) => {
    if (mins === 0) return "Immediately";
    if (mins < 60) return `${mins}m`;
    if (mins < 1440) return `${Math.round(mins / 60)}h`;
    return `${Math.round(mins / 1440)}d`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">SMS Sequences</h2>
        <Button size="sm" onClick={() => { resetForm(); setCreateOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> New Sequence
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Enrolled</TableHead>
                <TableHead className="w-32"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(sequences || []).map((seq: any) => (
                <TableRow key={seq.id} className="cursor-pointer" onClick={() => openEdit(seq)}>
                  <TableCell>
                    <p className="font-medium text-sm">{seq.name}</p>
                    {seq.description && <p className="text-xs text-muted-foreground">{seq.description}</p>}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px]">{seq.trigger_event}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={seq.is_active ? "default" : "secondary"} className="text-[10px]">
                      {seq.is_active ? "Active" : "Paused"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{seq.enrolled_count || 0}</TableCell>
                  <TableCell>
                    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => toggleActive(seq)}>
                        {seq.is_active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => deleteSequence(seq.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {(!sequences || sequences.length === 0) && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    No sequences yet. Create one to automate SMS follow-ups.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={createOpen} onOpenChange={(o) => { if (!o) resetForm(); setCreateOpen(o); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit Sequence" : "New SMS Sequence"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs text-muted-foreground">Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Welcome drip" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Trigger</label>
                <Select value={triggerEvent} onValueChange={setTriggerEvent}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">Manual Enroll</SelectItem>
                    <SelectItem value="lead_created">New Lead Created</SelectItem>
                    <SelectItem value="call_completed">Call Completed</SelectItem>
                    <SelectItem value="missed_call">Missed Call</SelectItem>
                    <SelectItem value="tag_added">Tag Added</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Description</label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional description..." />
            </div>

            {/* Steps */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Steps ({steps.length})</h3>
                <Button size="sm" variant="outline" onClick={addStep}>
                  <Plus className="h-3 w-3 mr-1" /> Add Step
                </Button>
              </div>

              {steps.map((step, idx) => (
                <Card key={idx} className="relative">
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <GripVertical className="h-4 w-4 text-muted-foreground" />
                        <Badge variant="outline" className="text-[10px]">Step {idx + 1}</Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <Select
                            value={String(step.delay_minutes)}
                            onValueChange={(v) => updateStep(idx, "delay_minutes", parseInt(v))}
                          >
                            <SelectTrigger className="h-7 text-xs w-28">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="0">Immediately</SelectItem>
                              <SelectItem value="5">5 minutes</SelectItem>
                              <SelectItem value="15">15 minutes</SelectItem>
                              <SelectItem value="30">30 minutes</SelectItem>
                              <SelectItem value="60">1 hour</SelectItem>
                              <SelectItem value="180">3 hours</SelectItem>
                              <SelectItem value="360">6 hours</SelectItem>
                              <SelectItem value="720">12 hours</SelectItem>
                              <SelectItem value="1440">1 day</SelectItem>
                              <SelectItem value="2880">2 days</SelectItem>
                              <SelectItem value="4320">3 days</SelectItem>
                              <SelectItem value="10080">7 days</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => removeStep(idx)}>
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
                      </div>
                    </div>
                    <Textarea
                      value={step.message_body}
                      onChange={(e) => updateStep(idx, "message_body", e.target.value)}
                      placeholder="Hi {{first_name}}, ..."
                      rows={2}
                      className="text-sm"
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Variables: {"{{first_name}}"}, {"{{last_name}}"}, {"{{company_name}}"}, {"{{phone}}"}
                    </p>
                  </CardContent>
                </Card>
              ))}

              {steps.length === 0 && (
                <div className="text-center py-6 text-muted-foreground border border-dashed rounded-lg">
                  <MessageSquare className="h-6 w-6 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">Add steps to define your SMS sequence</p>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { resetForm(); setCreateOpen(false); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !name.trim() || steps.length === 0}>
              {editId ? "Update" : "Create"} Sequence
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
