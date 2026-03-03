import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Users, Pencil, Trash2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";

const Lists = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");

  const { data: lists } = useQuery({ queryKey: ["contact-lists"], queryFn: async () => { const { data, error } = await supabase.from("contact_lists").select("*").order("created_at", { ascending: false }); if (error) throw error; return data; } });
  const { data: members } = useQuery({ queryKey: ["list-members"], queryFn: async () => { const { data, error } = await supabase.from("list_members").select("*"); if (error) throw error; return data; } });

  const save = useMutation({
    mutationFn: async () => {
      if (editing) {
        const { error } = await supabase.from("contact_lists").update({ name }).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("contact_lists").insert({ name, user_id: user!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["contact-lists"] }); closeDialog(); toast.success(editing ? "List updated" : "List created"); },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("contact_lists").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["contact-lists"] }); toast.success("List deleted"); },
    onError: (e: any) => toast.error(e.message),
  });

  const closeDialog = () => { setOpen(false); setEditing(null); setName(""); };
  const openEdit = (l: any) => { setEditing(l); setName(l.name); setOpen(true); };

  const enriched = (lists || []).map(l => ({ ...l, count: (members || []).filter(m => m.list_id === l.id).length }));
  const totalContacts = enriched.reduce((s, l) => s + l.count, 0);

  return (
    <DashboardLayout title="Lists" subtitle="Organize contacts into lists" actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />New List</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Total Lists", v: String(enriched.length) }, { l: "Total Contacts", v: String(totalContacts) }, { l: "Active Lists", v: String(enriched.filter(l => l.status === "Active").length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        {enriched.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {enriched.map(l => (
              <Card key={l.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div><p className="font-medium text-sm">{l.name}</p><p className="text-xs text-muted-foreground">Created {format(new Date(l.created_at), "MMM d")}</p></div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(l)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => del.mutate(l.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2"><Users className="h-4 w-4 text-muted-foreground" /><span className="text-sm font-medium">{l.count} contacts</span></div>
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className={l.status === "Active" ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"}>{l.status}</Badge>
                    <span className="text-xs text-muted-foreground">Updated {format(new Date(l.updated_at), "MMM d")}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No lists yet. Create one to organize your contacts.</CardContent></Card>}
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit List" : "New List"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="List name" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>{editing ? "Save" : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Lists;