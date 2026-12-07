import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, GitBranch, Settings, Trash2, GripVertical, ArrowDown, Play, Loader2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const triggerEvents = [
  "Manual", 
  "lead.created", 
  "lead.updated", 
  "call.completed", 
  "call.missed", 
  "lead.converted",
  "appointment.booked",
  "appointment.updated",
  "appointment.cancelled",
  "appointment.completed"
];
const actionTypes = [
  { value: "send_sms", label: "Send SMS", icon: "📱" },
  { value: "send_email", label: "Send Email", icon: "📧" },
  { value: "update_lead", label: "Update Lead Status", icon: "✏️" },
  { value: "add_tag", label: "Add Tag", icon: "🏷️" },
  { value: "create_reminder", label: "Create Reminder", icon: "⏰" },
  { value: "ai_summarize", label: "AI Summarize", icon: "🤖" },
  { value: "wait", label: "Wait / Delay", icon: "⏳" },
  { value: "condition", label: "Condition Check", icon: "🔀" },
  { value: "notify_team", label: "Notify Team", icon: "🔔" },
];

interface WorkflowStep {
  id?: string;
  step_order: number;
  step_type: string;
  action_type: string;
  config: Record<string, any>;
}

const Workflows = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [triggerEvent, setTriggerEvent] = useState("Manual");
  const [steps, setSteps] = useState<WorkflowStep[]>([]);
  const [builderOpen, setBuilderOpen] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);

  const { data: workflows } = useQuery({
    queryKey: ["workflows"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workflows").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: workflowSteps } = useQuery({
    queryKey: ["workflow-steps", builderOpen],
    enabled: !!builderOpen,
    queryFn: async () => {
      const { data } = await supabase
        .from("workflow_steps")
        .select("*")
        .eq("workflow_id", builderOpen!)
        .order("step_order", { ascending: true });
      return (data as any[]) || [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = { name, description, trigger_event: triggerEvent, steps: steps.length || 1 };
      if (editing) {
        const { error } = await supabase.from("workflows").update(payload).eq("id", editing.id);
        if (error) throw error;
        // Save steps
        await supabase.from("workflow_steps").delete().eq("workflow_id", editing.id);
        if (steps.length > 0) {
          const { error: sErr } = await supabase.from("workflow_steps").insert(
            steps.map((s, i) => ({
              workflow_id: editing.id,
              step_order: i,
              step_type: s.step_type,
              action_type: s.action_type,
              config: s.config,
            })) as any
          );
          if (sErr) throw sErr;
        }
      } else {
        const { data: wf, error } = await supabase
          .from("workflows")
          .insert({ ...payload, user_id: user!.id })
          .select("id")
          .single();
        if (error) throw error;
        if (steps.length > 0 && wf) {
          await supabase.from("workflow_steps").insert(
            steps.map((s, i) => ({
              workflow_id: wf.id,
              step_order: i,
              step_type: s.step_type,
              action_type: s.action_type,
              config: s.config,
            })) as any
          );
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workflows"] });
      closeDialog();
      toast.success(editing ? "Workflow updated" : "Workflow created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("workflows").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workflows"] });
      toast.success("Workflow deleted");
    },
  });

  const toggleActive = useMutation({
    mutationFn: async (w: any) => {
      const { error } = await supabase.from("workflows").update({ is_active: !w.is_active }).eq("id", w.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workflows"] }),
  });

  const runWorkflow = async (w: any) => {
    setRunningId(w.id);
    try {
      // Fetch a test lead to give the trigger-engine the minimum required context
      // so steps like send_sms, add_tag, create_reminder don't fail with missing fields
      const { data: testLead } = await supabase
        .from("leads")
        .select("id, phone, email, user_id")
        .limit(1)
        .maybeSingle();

      const { error } = await supabase.functions.invoke("trigger-engine", {
        body: {
          event: "manual.workflow",
          data: {
            workflow_id: w.id,
            workflow_name: w.name,
            // Provide lead context so step actions have the required fields
            lead_id: testLead?.id || null,
            phone: testLead?.phone || null,
            email: testLead?.email || null,
            user_id: testLead?.user_id || user?.id || null,
          },
        },
      });
      if (error) throw error;

      // Atomic increment — avoids race conditions with stale client value
      await supabase.rpc("increment_workflow_runs", { wf_id: w.id });
      qc.invalidateQueries({ queryKey: ["workflows"] });
      toast.success(`Workflow "${w.name}" executed`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Execution failed");
    }
    setRunningId(null);
  };


  const closeDialog = () => {
    setOpen(false);
    setEditing(null);
    setName("");
    setDescription("");
    setTriggerEvent("Manual");
    setSteps([]);
  };

  const openEdit = async (w: any) => {
    setEditing(w);
    setName(w.name);
    setDescription(w.description || "");
    setTriggerEvent(w.trigger_event || "Manual");
    // Load existing steps so editing doesn't wipe them
    const { data: existingSteps } = await supabase
      .from("workflow_steps")
      .select("*")
      .eq("workflow_id", w.id)
      .order("step_order", { ascending: true });
    setSteps((existingSteps as WorkflowStep[]) || []);
    setOpen(true);
  };


  const openBuilder = (w: any) => {
    setBuilderOpen(w.id);
    setEditing(w);
    setName(w.name);
    setDescription(w.description || "");
    setTriggerEvent(w.trigger_event || "Manual");
  };

  const addStep = () => {
    setSteps((prev) => [
      ...prev,
      { step_order: prev.length, step_type: "action", action_type: "send_sms", config: {} },
    ]);
  };

  const updateStep = (index: number, field: string, value: any) => {
    setSteps((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: value } : s))
    );
  };

  const updateStepConfig = (index: number, key: string, value: string) => {
    setSteps((prev) =>
      prev.map((s, i) => (i === index ? { ...s, config: { ...s.config, [key]: value } } : s))
    );
  };

  const removeStep = (index: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const moveStep = (from: number, to: number) => {
    if (to < 0 || to >= steps.length) return;
    setSteps((prev) => {
      const arr = [...prev];
      const [item] = arr.splice(from, 1);
      arr.splice(to, 0, item);
      return arr;
    });
  };

  // When builder opens, load existing steps
  const displaySteps = builderOpen && workflowSteps ? workflowSteps : steps;

  const allWorkflows = workflows || [];
  const activeCount = allWorkflows.filter((w) => w.is_active).length;
  const totalRuns = allWorkflows.reduce((s, w) => s + (w.runs_count || 0), 0);
  const avgSuccess = allWorkflows.length
    ? (allWorkflows.reduce((s, w) => s + Number(w.success_rate || 0), 0) / allWorkflows.length).toFixed(0)
    : "0";

  return (
    <DashboardLayout
      title="Workflows"
      subtitle="Automate multi-step processes"
      actions={
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-1" />
          New Workflow
        </Button>
      }
    >
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[
            { l: "Workflows", v: String(allWorkflows.length) },
            { l: "Active", v: String(activeCount) },
            { l: "Total Runs", v: String(totalRuns) },
            { l: "Avg Success", v: `${avgSuccess}%` },
          ].map((s) => (
            <Card key={s.l}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{s.l}</p>
                <p className="text-2xl font-bold font-display">{s.v}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {allWorkflows.length > 0 ? (
          <div className="space-y-3">
            {allWorkflows.map((w) => (
              <Card key={w.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <GitBranch className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm">{w.name}</p>
                      <Badge variant="secondary" className="text-[10px]">
                        {w.steps} steps
                      </Badge>
                    </div>
                    {w.description && (
                      <p className="text-xs text-muted-foreground mt-0.5">{w.description}</p>
                    )}
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>Trigger: {w.trigger_event || "Manual"}</span>
                      <span>•</span>
                      <span>{w.runs_count} runs</span>
                      <span>•</span>
                      <span>{Number(w.success_rate || 0).toFixed(0)}% success</span>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => openBuilder(w)}
                  >
                    <GitBranch className="h-3.5 w-3.5 mr-1" />
                    Builder
                  </Button>
                  {w.trigger_event === "Manual" && (
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => runWorkflow(w)}
                      disabled={runningId === w.id}
                    >
                      {runningId === w.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                  <Switch
                    checked={w.is_active ?? false}
                    onCheckedChange={() => toggleActive.mutate(w)}
                  />
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(w)}>
                    <Settings className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive"
                    onClick={() => del.mutate(w.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              No workflows yet. Create one to automate your processes.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Workflow" : "New Workflow"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Workflow name" />
              </div>
              <div className="space-y-2">
                <Label>Trigger Event</Label>
                <Select value={triggerEvent} onValueChange={setTriggerEvent}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {triggerEvents.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional description" rows={2} />
            </div>

            {/* Step Builder */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Steps</Label>
                <Button variant="outline" size="sm" onClick={addStep}>
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Add Step
                </Button>
              </div>

              {steps.length === 0 ? (
                <div className="border border-dashed border-border rounded-lg p-6 text-center text-sm text-muted-foreground">
                  No steps yet. Add steps to define your workflow actions.
                </div>
              ) : (
                <div className="space-y-2">
                  {steps.map((step, i) => (
                    <div key={i}>
                      <div className="flex items-start gap-2 p-3 border border-border rounded-lg bg-card">
                        <div className="flex flex-col gap-1 pt-1">
                          <button
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() => moveStep(i, i - 1)}
                            disabled={i === 0}
                          >
                            <GripVertical className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px] font-mono">
                              Step {i + 1}
                            </Badge>
                            <Select
                              value={step.action_type}
                              onValueChange={(v) => updateStep(i, "action_type", v)}
                            >
                              <SelectTrigger className="h-8 text-xs flex-1">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {actionTypes.map((a) => (
                                  <SelectItem key={a.value} value={a.value}>
                                    {a.icon} {a.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive shrink-0"
                              onClick={() => removeStep(i)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>

                          {/* Config fields based on action type */}
                          {step.action_type === "send_sms" && (
                            <Input
                              className="h-8 text-xs"
                              placeholder="SMS message template..."
                              value={step.config.message || ""}
                              onChange={(e) => updateStepConfig(i, "message", e.target.value)}
                            />
                          )}
                          {step.action_type === "send_email" && (
                            <div className="grid grid-cols-2 gap-2">
                              <Input className="h-8 text-xs" placeholder="Subject" value={step.config.subject || ""} onChange={(e) => updateStepConfig(i, "subject", e.target.value)} />
                              <Input className="h-8 text-xs" placeholder="Body" value={step.config.body || ""} onChange={(e) => updateStepConfig(i, "body", e.target.value)} />
                            </div>
                          )}
                          {step.action_type === "update_lead" && (
                            <Select value={step.config.status || ""} onValueChange={(v) => updateStepConfig(i, "status", v)}>
                              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="New status..." /></SelectTrigger>
                              <SelectContent>
                                {["New", "Contacted", "Interested", "Qualified", "Converted", "Lost"].map((s) => (
                                  <SelectItem key={s} value={s}>{s}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                          {step.action_type === "add_tag" && (
                            <Input className="h-8 text-xs" placeholder="Tag name..." value={step.config.tag || ""} onChange={(e) => updateStepConfig(i, "tag", e.target.value)} />
                          )}
                          {step.action_type === "wait" && (
                            <div className="flex items-center gap-2">
                              <Input className="h-8 text-xs w-20" type="number" placeholder="Minutes" value={step.config.delay_minutes || ""} onChange={(e) => updateStepConfig(i, "delay_minutes", e.target.value)} />
                              <span className="text-xs text-muted-foreground">minutes</span>
                            </div>
                          )}
                          {step.action_type === "condition" && (
                            <div className="grid grid-cols-3 gap-2">
                              <Select value={step.config.field || ""} onValueChange={(v) => updateStepConfig(i, "field", v)}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Field" /></SelectTrigger>
                                <SelectContent>
                                  {["status", "interested", "reached", "ai_score"].map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                                </SelectContent>
                              </Select>
                              <Select value={step.config.operator || ""} onValueChange={(v) => updateStepConfig(i, "operator", v)}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Op" /></SelectTrigger>
                                <SelectContent>
                                  {["equals", "not_equals", "greater_than", "contains"].map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                                </SelectContent>
                              </Select>
                              <Input className="h-8 text-xs" placeholder="Value" value={step.config.value || ""} onChange={(e) => updateStepConfig(i, "value", e.target.value)} />
                            </div>
                          )}
                          {step.action_type === "create_reminder" && (
                            <Input className="h-8 text-xs" placeholder="Reminder title..." value={step.config.title || ""} onChange={(e) => updateStepConfig(i, "title", e.target.value)} />
                          )}
                        </div>
                      </div>
                      {i < steps.length - 1 && (
                        <div className="flex justify-center py-1">
                          <ArrowDown className="h-4 w-4 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>Cancel</Button>
            <Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>
              {editing ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Builder Side Panel */}
      <Dialog open={!!builderOpen} onOpenChange={(v) => { if (!v) { setBuilderOpen(null); setEditing(null); } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Workflow Builder — {editing?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-accent/50 border border-border text-center">
              <Badge variant="secondary" className="text-xs font-mono">{editing?.trigger_event || "Manual"}</Badge>
              <p className="text-[10px] text-muted-foreground mt-1">Trigger Event</p>
            </div>

            {(displaySteps || []).length > 0 ? (
              (displaySteps || []).map((step: any, i: number) => (
                <div key={step.id || i}>
                  <div className="flex justify-center py-0.5"><ArrowDown className="h-3.5 w-3.5 text-muted-foreground" /></div>
                  <div className="p-3 border border-border rounded-lg bg-card">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">Step {i + 1}</Badge>
                      <span className="text-sm font-medium">
                        {actionTypes.find((a) => a.value === step.action_type)?.icon}{" "}
                        {actionTypes.find((a) => a.value === step.action_type)?.label || step.action_type}
                      </span>
                    </div>
                    {Object.keys(step.config || {}).length > 0 && (
                      <div className="mt-2 text-xs text-muted-foreground font-mono">
                        {Object.entries(step.config).map(([k, v]) => (
                          <div key={k}>{k}: {String(v)}</div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center text-sm text-muted-foreground py-6">
                No steps defined. Edit this workflow to add steps.
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setBuilderOpen(null); setEditing(null); }}>
              Close
            </Button>
            <Button onClick={() => { setBuilderOpen(null); openEdit(editing); }}>
              Edit Steps
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Workflows;
