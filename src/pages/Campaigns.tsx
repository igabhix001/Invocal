import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Play, Pause, Pencil, Trash2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";
import { toast } from "sonner";

const statusColor: Record<string, string> = {
  Active: "bg-green-500/10 text-green-600", Paused: "bg-yellow-500/10 text-yellow-600",
  Completed: "bg-primary/10 text-primary", Draft: "bg-muted text-muted-foreground",
};

const Campaigns = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("Draft");

  const { data: campaigns } = useQuery({
    queryKey: ["campaigns"],
    queryFn: async () => {
      const { data, error } = await supabase.from("campaigns").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: campaignLeads } = useQuery({
    queryKey: ["campaign-leads"],
    queryFn: async () => {
      const { data, error } = await supabase.from("campaign_leads").select("*");
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (editing) {
        const { error } = await supabase.from("campaigns").update({ name, status }).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("campaigns").insert({ name, status, user_id: user!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["campaigns"] }); closeDialog(); toast.success(editing ? "Campaign updated" : "Campaign created"); },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("campaigns").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["campaigns"] }); toast.success("Campaign deleted"); },
    onError: (e: any) => toast.error(e.message),
  });

  const toggleStatus = useMutation({
    mutationFn: async (c: any) => {
      const newStatus = c.status === "Active" ? "Paused" : "Active";
      const { error } = await supabase.from("campaigns").update({ status: newStatus }).eq("id", c.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["campaigns"] }),
  });

  const closeDialog = () => { setOpen(false); setEditing(null); setName(""); setStatus("Draft"); };
  const openEdit = (c: any) => { setEditing(c); setName(c.name); setStatus(c.status); setOpen(true); };

  const enriched = campaigns?.map((c) => {
    const cls = campaignLeads?.filter((cl) => cl.campaign_id === c.id) || [];
    const totalLeads = cls.length;
    const called = cls.filter((cl) => cl.called).length;
    const converted = cls.filter((cl) => cl.converted).length;
    const progress = totalLeads > 0 ? Math.round((called / totalLeads) * 100) : 0;
    return { ...c, totalLeads, called, converted, progress };
  }) || [];

  const active = enriched.filter((c) => c.status === "Active").length;
  const totalLeads = enriched.reduce((s, c) => s + c.totalLeads, 0);
  const totalConverted = enriched.reduce((s, c) => s + c.converted, 0);
  const overallConv = totalLeads > 0 ? ((totalConverted / totalLeads) * 100).toFixed(1) : "0";

  return (
    <DashboardLayout title="Campaigns" subtitle="Manage calling campaigns" actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />New Campaign</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Total Campaigns", v: String(enriched.length) }, { l: "Active", v: String(active) }, { l: "Total Leads", v: String(totalLeads) }, { l: "Overall Conversion", v: `${overallConv}%` }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">All Campaigns</CardTitle></CardHeader>
          <CardContent>
            {enriched.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Campaign</TableHead><TableHead>Status</TableHead><TableHead>Leads</TableHead><TableHead>Called</TableHead><TableHead>Converted</TableHead><TableHead>Progress</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {enriched.map(c => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell><Badge variant="secondary" className={statusColor[c.status] || ""}>{c.status}</Badge></TableCell>
                      <TableCell>{c.totalLeads}</TableCell><TableCell>{c.called}</TableCell><TableCell>{c.converted}</TableCell>
                      <TableCell><div className="flex items-center gap-2"><Progress value={c.progress} className="w-20 h-2" /><span className="text-xs text-muted-foreground">{c.progress}%</span></div></TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => toggleStatus.mutate(c)}>{c.status === "Active" ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => del.mutate(c.id)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No campaigns yet. Create one to get started.</p>}
          </CardContent>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Campaign" : "New Campaign"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Campaign name" /></div>
            <div className="space-y-2"><Label>Status</Label>
              <Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Draft">Draft</SelectItem><SelectItem value="Active">Active</SelectItem><SelectItem value="Paused">Paused</SelectItem><SelectItem value="Completed">Completed</SelectItem></SelectContent></Select>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>{editing ? "Save" : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Campaigns;