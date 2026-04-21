import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Tag as TagIcon, X, Pencil } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useOrgId } from "@/hooks/useOrgId";
import { useState } from "react";
import { toast } from "sonner";

const colorMap: Record<string, string> = {
  blue: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  red: "bg-red-500/10 text-red-600 border-red-500/20",
  green: "bg-green-500/10 text-green-600 border-green-500/20",
  yellow: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  purple: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  pink: "bg-pink-500/10 text-pink-600 border-pink-500/20",
  orange: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  cyan: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
};
const colors = Object.keys(colorMap);

const Tags = () => {
  const { user } = useAuth();
  const { orgId } = useOrgId();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState("blue");

  const { data: tags } = useQuery({ queryKey: ["tags"], queryFn: async () => { const { data, error } = await supabase.from("tags").select("*").order("name"); if (error) throw error; return data; } });
  const { data: leadTags } = useQuery({ queryKey: ["lead-tags"], queryFn: async () => { const { data, error } = await supabase.from("lead_tags").select("*"); if (error) throw error; return data; } });

  const save = useMutation({
    mutationFn: async () => {
      if (editing) {
        const { error } = await supabase.from("tags").update({ name, color }).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("tags").insert({ name, color, user_id: user!.id, org_id: orgId });
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tags"] }); closeDialog(); toast.success(editing ? "Tag updated" : "Tag created"); },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("tags").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tags"] }); toast.success("Tag deleted"); },
    onError: (e: any) => toast.error(e.message),
  });

  const closeDialog = () => { setOpen(false); setEditing(null); setName(""); setColor("blue"); };
  const openEdit = (t: any) => { setEditing(t); setName(t.name); setColor(t.color || "blue"); setOpen(true); };

  const enriched = (tags || []).map(t => ({ ...t, count: (leadTags || []).filter(lt => lt.tag_id === t.id).length }));
  const totalTagged = new Set((leadTags || []).map(lt => lt.lead_id)).size;

  return (
    <DashboardLayout title="Tags" subtitle="Categorize leads and contacts" actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />New Tag</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Total Tags", v: String(enriched.length) }, { l: "Tagged Contacts", v: String(totalTagged) }, { l: "Assignments", v: String((leadTags || []).length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">All Tags</CardTitle></CardHeader>
          <CardContent>
            {enriched.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {enriched.map(t => (
                  <div key={t.id} className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${colorMap[t.color || "blue"] || colorMap.blue}`}>
                    <TagIcon className="h-3.5 w-3.5" />
                    <span className="text-sm font-medium">{t.name}</span>
                    <Badge variant="secondary" className="text-xs h-5 px-1.5">{t.count}</Badge>
                    <button className="ml-1 opacity-50 hover:opacity-100" onClick={() => openEdit(t)}><Pencil className="h-3 w-3" /></button>
                    <button className="opacity-50 hover:opacity-100" onClick={() => del.mutate(t.id)}><X className="h-3 w-3" /></button>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No tags yet. Create tags to categorize your leads.</p>}
          </CardContent>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Tag" : "New Tag"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Tag name" /></div>
            <div className="space-y-2"><Label>Color</Label>
              <Select value={color} onValueChange={setColor}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{colors.map(c => <SelectItem key={c} value={c}><span className="capitalize">{c}</span></SelectItem>)}</SelectContent></Select>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>{editing ? "Save" : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Tags;