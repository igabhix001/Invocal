import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Trash2, Ban, Upload } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useOrgId } from "@/hooks/useOrgId";
import { format } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";

const DncList = () => {
  const { user } = useAuth();
  const { orgId } = useOrgId();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [dncName, setDncName] = useState("");
  const [reason, setReason] = useState("Manual");
  const [search, setSearch] = useState("");

  const { data: dncNumbers } = useQuery({ queryKey: ["dnc-numbers"], queryFn: async () => { const { data, error } = await supabase.from("dnc_numbers").select("*").order("created_at", { ascending: false }); if (error) throw error; return data; } });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("dnc_numbers").insert({ phone, name: dncName || null, reason, user_id: user!.id, org_id: orgId });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["dnc-numbers"] }); closeDialog(); toast.success("Number added to DNC list"); },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("dnc_numbers").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["dnc-numbers"] }); toast.success("Number removed from DNC list"); },
    onError: (e: any) => toast.error(e.message),
  });

  const closeDialog = () => { setOpen(false); setPhone(""); setDncName(""); setReason("Manual"); };

  const numbers = (dncNumbers || []).filter(n => !search || n.phone.includes(search) || (n.name || "").toLowerCase().includes(search.toLowerCase()));

  return (
    <DashboardLayout title="DNC List" subtitle="Do Not Call registry" actions={<div className="flex gap-2"><Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />Add Number</Button></div>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Total Blocked", v: String((dncNumbers || []).length) }, { l: "Manual", v: String((dncNumbers || []).filter(n => n.added_by === "Manual").length) }, { l: "Auto-blocked", v: String((dncNumbers || []).filter(n => n.added_by !== "Manual").length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-destructive/10 flex items-center justify-center"><Ban className="h-5 w-5 text-destructive" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-xl font-bold font-display">{s.v}</p></div></CardContent></Card>
          ))}
        </div>
        <div className="relative w-full max-w-sm"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search DNC list..." className="pl-8 h-9" value={search} onChange={e => setSearch(e.target.value)} /></div>
        <Card>
          <CardContent className="p-0">
            {numbers.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Phone</TableHead><TableHead>Name</TableHead><TableHead>Reason</TableHead><TableHead>Added By</TableHead><TableHead>Date</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {numbers.map(d => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium font-mono">{d.phone}</TableCell>
                      <TableCell>{d.name || "Unknown"}</TableCell>
                      <TableCell className="text-muted-foreground">{d.reason}</TableCell>
                      <TableCell className="text-muted-foreground">{d.added_by}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{format(new Date(d.created_at), "MMM d, yyyy")}</TableCell>
                      <TableCell><Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => del.mutate(d.id)}><Trash2 className="h-3.5 w-3.5" /></Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No numbers on DNC list</p>}
          </CardContent>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add to DNC List</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Phone Number</Label><Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1 (555) 000-0000" /></div>
            <div className="space-y-2"><Label>Name (optional)</Label><Input value={dncName} onChange={e => setDncName(e.target.value)} placeholder="Contact name" /></div>
            <div className="space-y-2"><Label>Reason</Label><Input value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason for blocking" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={() => add.mutate()} disabled={!phone.trim() || add.isPending}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default DncList;