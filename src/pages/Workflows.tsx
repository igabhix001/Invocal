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
import { Plus, GitBranch, Settings, Trash2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";
import { toast } from "sonner";

const triggerEvents = ["Manual", "lead.created", "lead.updated", "call.completed", "call.missed", "lead.converted"];

const Workflows = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [triggerEvent, setTriggerEvent] = useState("Manual");
  const [steps, setSteps] = useState("1");

  const { data: workflows } = useQuery({ queryKey: ["workflows"], queryFn: async () => { const { data, error } = await supabase.from("workflows").select("*").order("created_at", { ascending: false }); if (error) throw error; return data; } });

  const save = useMutation({
    mutationFn: async () => {
      const payload = { name, description, trigger_event: triggerEvent, steps: parseInt(steps) || 1 };
      if (editing) {
        const { error } = await supabase.from("workflows").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("workflows").insert({ ...payload, user_id: user!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["workflows"] }); closeDialog(); toast.success(editing ? "Workflow updated" : "Workflow created"); },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("workflows").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["workflows"] }); toast.success("Workflow deleted"); },
    onError: (e: any) => toast.error(e.message),
  });

  const toggleActive = useMutation({
    mutationFn: async (w: any) => { const { error } = await supabase.from("workflows").update({ is_active: !w.is_active }).eq("id", w.id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workflows"] }),
  });

  const closeDialog = () => { setOpen(false); setEditing(null); setName(""); setDescription(""); setTriggerEvent("Manual"); setSteps("1"); };
  const openEdit = (w: any) => { setEditing(w); setName(w.name); setDescription(w.description || ""); setTriggerEvent(w.trigger_event || "Manual"); setSteps(String(w.steps || 1)); setOpen(true); };

  const allWorkflows = workflows || [];
  const activeCount = allWorkflows.filter(w => w.is_active).length;
  const totalRuns = allWorkflows.reduce((s, w) => s + (w.runs_count || 0), 0);
  const avgSuccess = allWorkflows.length ? (allWorkflows.reduce((s, w) => s + Number(w.success_rate || 0), 0) / allWorkflows.length).toFixed(0) : "0";

  return (
    <DashboardLayout title="Workflows" subtitle="Automate multi-step processes" actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />New Workflow</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Workflows", v: String(allWorkflows.length) }, { l: "Active", v: String(activeCount) }, { l: "Total Runs", v: String(totalRuns) }, { l: "Avg Success", v: `${avgSuccess}%` }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        {allWorkflows.length > 0 ? (
          <div className="space-y-3">
            {allWorkflows.map(w => (
              <Card key={w.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><GitBranch className="h-5 w-5 text-primary" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2"><p className="font-medium text-sm">{w.name}</p><Badge variant="secondary" className="text-[10px]">{w.steps} steps</Badge></div>
                    {w.description && <p className="text-xs text-muted-foreground mt-0.5">{w.description}</p>}
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>Trigger: {w.trigger_event || "Manual"}</span><span>•</span><span>{w.runs_count} runs</span><span>•</span><span>{Number(w.success_rate || 0).toFixed(0)}% success</span>
                    </div>
                  </div>
                  <Switch checked={w.is_active ?? false} onCheckedChange={() => toggleActive.mutate(w)} />
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(w)}><Settings className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => del.mutate(w.id)}><Trash2 className="h-4 w-4" /></Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No workflows yet. Create one to automate your processes.</CardContent></Card>}
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Workflow" : "New Workflow"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Workflow name" /></div>
            <div className="space-y-2"><Label>Description</Label><Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional description" rows={2} /></div>
            <div className="space-y-2"><Label>Trigger Event</Label>
              <Select value={triggerEvent} onValueChange={setTriggerEvent}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{triggerEvents.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-2"><Label>Steps</Label><Input type="number" min="1" value={steps} onChange={e => setSteps(e.target.value)} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>{editing ? "Save" : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Workflows;