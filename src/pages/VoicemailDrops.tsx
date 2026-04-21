import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Play, Trash2, Voicemail, Pencil } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useOrgId } from "@/hooks/useOrgId";
import { useState } from "react";
import { toast } from "sonner";

const VoicemailDrops = () => {
  const { user } = useAuth();
  const { orgId } = useOrgId();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("30");

  const { data: drops } = useQuery({ queryKey: ["voicemail-templates"], queryFn: async () => { const { data, error } = await supabase.from("voicemail_templates").select("*").order("created_at", { ascending: false }); if (error) throw error; return data; } });

  const save = useMutation({
    mutationFn: async () => {
      const payload = { name, duration_seconds: parseInt(duration) || 30 };
      if (editing) {
        const { error } = await supabase.from("voicemail_templates").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("voicemail_templates").insert({ ...payload, user_id: user!.id, org_id: orgId });
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["voicemail-templates"] }); closeDialog(); toast.success(editing ? "Template updated" : "Template created"); },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("voicemail_templates").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["voicemail-templates"] }); toast.success("Template deleted"); },
    onError: (e: any) => toast.error(e.message),
  });

  const closeDialog = () => { setOpen(false); setEditing(null); setName(""); setDuration("30"); };
  const openEdit = (d: any) => { setEditing(d); setName(d.name); setDuration(String(d.duration_seconds || 30)); setOpen(true); };

  const templates = drops || [];
  const totalUses = templates.reduce((s, t) => s + (t.uses_count || 0), 0);

  return (
    <DashboardLayout title="Voicemail Drops" subtitle="Pre-recorded voicemail messages" actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />Record New</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Total Templates", v: String(templates.length) }, { l: "Times Used", v: String(totalUses) }, { l: "Active", v: String(templates.filter(t => t.is_active).length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Voicemail Templates</CardTitle></CardHeader>
          <CardContent>
            {templates.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Duration</TableHead><TableHead>Uses</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {templates.map(d => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium flex items-center gap-2"><Voicemail className="h-4 w-4 text-muted-foreground" />{d.name}</TableCell>
                      <TableCell>{Math.floor((d.duration_seconds || 0) / 60)}:{String((d.duration_seconds || 0) % 60).padStart(2, "0")}</TableCell>
                      <TableCell>{d.uses_count}</TableCell>
                      <TableCell><Badge variant="secondary" className={d.is_active ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"}>{d.is_active ? "Active" : "Inactive"}</Badge></TableCell>
                      <TableCell className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(d)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => del.mutate(d.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No voicemail templates yet</p>}
          </CardContent>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Voicemail" : "New Voicemail Template"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Template name" /></div>
            <div className="space-y-2"><Label>Duration (seconds)</Label><Input type="number" min="1" value={duration} onChange={e => setDuration(e.target.value)} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>{editing ? "Save" : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default VoicemailDrops;