import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Plus, Users, Upload } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import CsvImport from "@/components/CsvImport";

const Contacts = () => {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedList, setSelectedList] = useState("");
  const [search, setSearch] = useState("");
  const [importListId, setImportListId] = useState("");
  const [importPickerOpen, setImportPickerOpen] = useState(false);

  const { data: leads } = useQuery({
    queryKey: ["contacts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: lists } = useQuery({
    queryKey: ["contact-lists"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contact_lists").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: listMembers } = useQuery({
    queryKey: ["list-members"],
    queryFn: async () => {
      const { data, error } = await supabase.from("list_members").select("*");
      if (error) throw error;
      return data;
    },
  });

  const assignToList = useMutation({
    mutationFn: async () => {
      const existing = (listMembers || []).filter(m => m.list_id === selectedList).map(m => m.lead_id);
      const newMembers = selected.filter(id => !existing.includes(id)).map(id => ({ list_id: selectedList, lead_id: id }));
      if (newMembers.length === 0) { toast.info("All selected contacts are already in this list."); return; }
      const { error } = await supabase.from("list_members").insert(newMembers);
      if (error) throw error;
      return newMembers.length;
    },
    onSuccess: (count) => {
      if (count) {
        qc.invalidateQueries({ queryKey: ["list-members"] });
        toast.success(`Added ${count} contacts to list`);
      }
      setAssignOpen(false);
      setSelected([]);
      setSelectedList("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const contacts = leads || [];
  const filtered = contacts.filter(c => {
    if (!search) return true;
    return `${c.first_name} ${c.last_name} ${c.phone}`.toLowerCase().includes(search.toLowerCase());
  });

  const allSelected = filtered.length > 0 && selected.length === filtered.length;
  const toggleAll = () => setSelected(allSelected ? [] : filtered.map(c => c.id));
  const toggleOne = (id: string) => setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const getListNames = (leadId: string) => {
    const memberEntries = (listMembers || []).filter(m => m.lead_id === leadId);
    return memberEntries.map(m => (lists || []).find(l => l.id === m.list_id)?.name).filter(Boolean);
  };

  return (
    <DashboardLayout title="Contacts" subtitle="Manage your contact database" actions={
      <div className="flex gap-2">
        {selected.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => setAssignOpen(true)}>
            <Users className="h-4 w-4 mr-1" />Add to List ({selected.length})
          </Button>
        )}
        {importListId ? (
          <CsvImport listId={importListId} onComplete={() => { qc.invalidateQueries({ queryKey: ["contacts"] }); qc.invalidateQueries({ queryKey: ["list-members"] }); setImportListId(""); }} />
        ) : (
          <Button size="sm" variant="outline" onClick={() => setImportPickerOpen(true)}>
            <Upload className="h-4 w-4 mr-1" />Import CSV
          </Button>
        )}
        <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Contact</Button>
      </div>
    }>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Total Contacts", v: String(contacts.length) }, { l: "With Consent", v: String(contacts.filter(c => c.consent).length) }, { l: "Interested", v: String(contacts.filter(c => c.interested === "Yes").length) }, { l: "In Lists", v: String(new Set((listMembers || []).map(m => m.lead_id)).size) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <div className="relative w-full max-w-sm"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search contacts..." className="pl-8 h-9" value={search} onChange={e => setSearch(e.target.value)} /></div>
        <Card>
          <CardContent className="p-0">
            {filtered.length > 0 ? (
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="w-10"><Checkbox checked={allSelected} onCheckedChange={toggleAll} /></TableHead>
                  <TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Status</TableHead><TableHead>Interested</TableHead><TableHead>Lists</TableHead><TableHead>Score</TableHead><TableHead>Added</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {filtered.map(c => (
                    <TableRow key={c.id}>
                      <TableCell><Checkbox checked={selected.includes(c.id)} onCheckedChange={() => toggleOne(c.id)} /></TableCell>
                      <TableCell className="font-medium">{c.first_name} {c.last_name}</TableCell>
                      <TableCell className="text-muted-foreground">{c.phone}</TableCell>
                      <TableCell>{c.status}</TableCell>
                      <TableCell>{c.interested || "—"}</TableCell>
                      <TableCell>
                        {getListNames(c.id).length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {getListNames(c.id).map(n => <span key={n} className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">{n}</span>)}
                          </div>
                        ) : <span className="text-xs text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell>{c.ai_score != null ? c.ai_score : "—"}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{format(new Date(c.created_at), "MMM d, yyyy")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No contacts yet</p>}
          </CardContent>
        </Card>
      </div>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add {selected.length} contacts to a list</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <Select value={selectedList} onValueChange={setSelectedList}>
              <SelectTrigger><SelectValue placeholder="Select a list" /></SelectTrigger>
              <SelectContent>
                {(lists || []).map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {(!lists || lists.length === 0) && <p className="text-xs text-muted-foreground">No lists yet. Create one on the Lists page first.</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={() => assignToList.mutate()} disabled={!selectedList || assignToList.isPending}>Add to List</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import CSV — pick list first */}
      <Dialog open={importPickerOpen} onOpenChange={setImportPickerOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Select a list for CSV import</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Imported contacts will be added to this list.</p>
          <Select value={importListId} onValueChange={setImportListId}>
            <SelectTrigger><SelectValue placeholder="Select a list" /></SelectTrigger>
            <SelectContent>
              {(lists || []).map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {(!lists || lists.length === 0) && <p className="text-xs text-muted-foreground">No lists yet. Create one on the Lists page first.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setImportPickerOpen(false); setImportListId(""); }}>Cancel</Button>
            <Button disabled={!importListId} onClick={() => setImportPickerOpen(false)}>Continue</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Contacts;
