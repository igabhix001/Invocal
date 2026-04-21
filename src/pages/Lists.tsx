import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Users, Pencil, Trash2, Settings2, Eye, Download } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useOrgId } from "@/hooks/useOrgId";
import { format } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import CsvImport from "@/components/CsvImport";
import { useColumnVisibility, type ColumnDef } from "@/components/ColumnVisibilityToggle";
import ManageFieldsDialog from "@/components/ManageFieldsDialog";

const LIST_VIEW_COLUMNS: ColumnDef[] = [
  { key: "name", label: "Name" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email", defaultVisible: false },
  { key: "companyName", label: "Company", defaultVisible: false },
  { key: "title", label: "Title", defaultVisible: false },
  { key: "status", label: "Status" },
  { key: "website", label: "Website", defaultVisible: false },
  { key: "companyType", label: "Company Type", defaultVisible: false },
  { key: "companyState", label: "Company State", defaultVisible: false },
  { key: "linkedinUrl", label: "LinkedIn", defaultVisible: false },
  { key: "directPhone2", label: "Phone 2", defaultVisible: false },
  { key: "address", label: "Address", defaultVisible: false },
  { key: "city", label: "City", defaultVisible: false },
  { key: "state", label: "State", defaultVisible: false },
  { key: "zip", label: "Zip", defaultVisible: false },
  { key: "source", label: "Source", defaultVisible: false },
  { key: "reason", label: "Reason", defaultVisible: false },
  { key: "note", label: "Note", defaultVisible: false },
  { key: "aiScore", label: "AI Score", defaultVisible: false },
  { key: "aiSummary", label: "AI Summary", defaultVisible: false },
  { key: "reached", label: "Reached", defaultVisible: false },
  { key: "interested", label: "Interested", defaultVisible: false },
  { key: "followUp", label: "Follow Up", defaultVisible: false },
  { key: "timePref", label: "Time Pref", defaultVisible: false },
  { key: "consent", label: "Consent", defaultVisible: false },
];

const Lists = () => {
  const { user } = useAuth();
  const { orgId } = useOrgId();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");
  const [viewingList, setViewingList] = useState<any>(null);
  const { visible: visibleCols, setVisible: setVisibleCols, isVisible } = useColumnVisibility(LIST_VIEW_COLUMNS);

  // Custom field management
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const [fieldsListId, setFieldsListId] = useState<string>("");
  const [newFieldName, setNewFieldName] = useState("");

  const { data: lists } = useQuery({ queryKey: ["contact-lists"], queryFn: async () => { const { data, error } = await supabase.from("contact_lists").select("*").order("created_at", { ascending: false }); if (error) throw error; return data; } });
  const { data: members } = useQuery({ queryKey: ["list-members"], queryFn: async () => { const { data, error } = await supabase.from("list_members").select("*, leads(*)"); if (error) throw error; return data; } });
  const { data: customFields } = useQuery({ queryKey: ["list-custom-fields"], queryFn: async () => { const { data, error } = await supabase.from("list_custom_fields").select("*").order("field_order"); if (error) throw error; return data; } });
  const { data: customValues } = useQuery({ queryKey: ["list-member-custom-values"], queryFn: async () => { const { data, error } = await supabase.from("list_member_custom_values").select("*"); if (error) throw error; return data; } });

  const save = useMutation({
    mutationFn: async () => {
      if (editing) {
        const { error } = await supabase.from("contact_lists").update({ name }).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("contact_lists").insert({ name, user_id: user!.id, org_id: orgId });
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["contact-lists"] }); closeDialog(); toast.success(editing ? "List updated" : "List created"); },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("contact_lists").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["contact-lists"] }); qc.invalidateQueries({ queryKey: ["list-members"] }); qc.invalidateQueries({ queryKey: ["list-custom-fields"] }); qc.invalidateQueries({ queryKey: ["list-member-custom-values"] }); toast.success("List deleted"); },
    onError: (e: any) => toast.error(e.message),
  });

  const addField = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("list_custom_fields").insert({ list_id: fieldsListId, field_name: newFieldName });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["list-custom-fields"] }); setNewFieldName(""); toast.success("Field added"); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteField = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("list_custom_fields").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["list-custom-fields"] }); qc.invalidateQueries({ queryKey: ["list-member-custom-values"] }); toast.success("Field removed"); },
    onError: (e: any) => toast.error(e.message),
  });

  const closeDialog = () => { setOpen(false); setEditing(null); setName(""); };
  const openEdit = (l: any) => { setEditing(l); setName(l.name); setOpen(true); };
  const openFields = (l: any) => { setFieldsListId(l.id); setFieldsOpen(true); };

  const enriched = (lists || []).map(l => ({ ...l, count: (members || []).filter(m => m.list_id === l.id).length }));
  const totalContacts = enriched.reduce((s, l) => s + l.count, 0);

  const listFields = (customFields || []).filter(f => f.list_id === fieldsListId);

  // View list members
  const viewMembers = viewingList ? (members || []).filter(m => m.list_id === viewingList.id) : [];
  const viewFields = viewingList ? (customFields || []).filter(f => f.list_id === viewingList.id) : [];

  const getCustomValue = (memberId: string, fieldId: string) => {
    return (customValues || []).find(v => v.list_member_id === memberId && v.field_id === fieldId)?.value || "";
  };

  const exportList = (list: any) => {
    const listMembers = (members || []).filter(m => m.list_id === list.id);
    const fields = (customFields || []).filter(f => f.list_id === list.id);
    const headers = ["First Name", "Last Name", "Phone", "Status", ...fields.map(f => f.field_name)];
    const rows = listMembers.map((m: any) => [
      m.leads?.first_name || "",
      m.leads?.last_name || "",
      m.leads?.phone || "",
      m.leads?.status || "",
      ...fields.map(f => getCustomValue(m.id, f.id)),
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${list.name.replace(/[^a-z0-9]/gi, "_")}_export.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${listMembers.length} contacts`);
  };

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["contact-lists"] });
    qc.invalidateQueries({ queryKey: ["list-members"] });
    qc.invalidateQueries({ queryKey: ["list-custom-fields"] });
    qc.invalidateQueries({ queryKey: ["list-member-custom-values"] });
    qc.invalidateQueries({ queryKey: ["contacts"] });
  };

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
                      <CsvImport listId={l.id} onComplete={invalidateAll} />
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => exportList(l)} title="Export CSV"><Download className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setViewingList(l)} title="View contacts"><Eye className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openFields(l)} title="Custom fields"><Settings2 className="h-4 w-4" /></Button>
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

      {/* Create/Edit List Dialog */}
      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit List" : "New List"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="List name" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>{editing ? "Save" : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Custom Fields Management Dialog */}
      <Dialog open={fieldsOpen} onOpenChange={setFieldsOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Custom Fields</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Manage custom column headers for this list.</p>
          <div className="space-y-2">
            {listFields.length > 0 ? listFields.map(f => (
              <div key={f.id} className="flex items-center justify-between p-2 rounded border">
                <span className="text-sm">{f.field_name}</span>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteField.mutate(f.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            )) : <p className="text-xs text-muted-foreground">No custom fields yet.</p>}
          </div>
          <div className="flex gap-2">
            <Input value={newFieldName} onChange={e => setNewFieldName(e.target.value)} placeholder="New field name" className="flex-1" />
            <Button size="sm" onClick={() => addField.mutate()} disabled={!newFieldName.trim() || addField.isPending}>Add</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View List Members Dialog */}
      <Dialog open={!!viewingList} onOpenChange={(v) => { if (!v) setViewingList(null); }}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>{viewingList?.name} — Contacts</DialogTitle>
              <ManageFieldsDialog
                columns={LIST_VIEW_COLUMNS}
                visible={visibleCols}
                onChange={setVisibleCols}
                customFields={viewFields.map(f => ({ id: f.id, name: f.field_name }))}
                onAddCustomField={(fieldName) => {
                  if (!viewingList) return;
                  supabase.from("list_custom_fields").insert({ list_id: viewingList.id, field_name: fieldName }).then(({ error }) => {
                    if (error) { toast.error(error.message); return; }
                    qc.invalidateQueries({ queryKey: ["list-custom-fields"] });
                    toast.success("Field added");
                  });
                }}
                onDeleteCustomField={(id) => deleteField.mutate(id)}
              />
            </div>
          </DialogHeader>
          {viewMembers.length > 0 ? (
            <div className="overflow-auto rounded border">
              <Table>
                <TableHeader>
                  <TableRow>
                    {isVisible("name") && <TableHead>Name</TableHead>}
                    {isVisible("phone") && <TableHead>Phone</TableHead>}
                    {isVisible("email") && <TableHead>Email</TableHead>}
                    {isVisible("companyName") && <TableHead>Company</TableHead>}
                    {isVisible("title") && <TableHead>Title</TableHead>}
                    {isVisible("status") && <TableHead>Status</TableHead>}
                    {isVisible("website") && <TableHead>Website</TableHead>}
                    {isVisible("companyType") && <TableHead>Type</TableHead>}
                    {isVisible("companyState") && <TableHead>State</TableHead>}
                    {isVisible("linkedinUrl") && <TableHead>LinkedIn</TableHead>}
                    {isVisible("directPhone2") && <TableHead>Phone 2</TableHead>}
                    {isVisible("address") && <TableHead>Address</TableHead>}
                    {isVisible("city") && <TableHead>City</TableHead>}
                    {isVisible("state") && <TableHead>State</TableHead>}
                    {isVisible("zip") && <TableHead>Zip</TableHead>}
                    {isVisible("source") && <TableHead>Source</TableHead>}
                    {isVisible("reason") && <TableHead>Reason</TableHead>}
                    {isVisible("note") && <TableHead>Note</TableHead>}
                    {isVisible("aiScore") && <TableHead>AI Score</TableHead>}
                    {isVisible("aiSummary") && <TableHead>AI Summary</TableHead>}
                    {isVisible("reached") && <TableHead>Reached</TableHead>}
                    {isVisible("interested") && <TableHead>Interested</TableHead>}
                    {isVisible("followUp") && <TableHead>Follow Up</TableHead>}
                    {isVisible("timePref") && <TableHead>Time Pref</TableHead>}
                    {isVisible("consent") && <TableHead>Consent</TableHead>}
                    {viewFields.map(f => <TableHead key={f.id} className="text-primary">{f.field_name}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewMembers.map((m: any) => (
                    <TableRow key={m.id}>
                      {isVisible("name") && <TableCell className="font-medium">{m.leads?.first_name} {m.leads?.last_name}</TableCell>}
                      {isVisible("phone") && <TableCell className="text-muted-foreground">{m.leads?.phone}</TableCell>}
                      {isVisible("email") && <TableCell className="text-xs">{m.leads?.email || "—"}</TableCell>}
                      {isVisible("companyName") && <TableCell className="text-xs">{m.leads?.company_name || "—"}</TableCell>}
                      {isVisible("title") && <TableCell className="text-xs">{m.leads?.title || "—"}</TableCell>}
                      {isVisible("status") && <TableCell>{m.leads?.status}</TableCell>}
                      {isVisible("website") && <TableCell className="text-xs">{m.leads?.website || "—"}</TableCell>}
                      {isVisible("companyType") && <TableCell className="text-xs">{m.leads?.company_type || "—"}</TableCell>}
                      {isVisible("companyState") && <TableCell className="text-xs">{m.leads?.company_state || "—"}</TableCell>}
                      {isVisible("linkedinUrl") && <TableCell className="text-xs max-w-[120px] truncate">{m.leads?.linkedin_url || "—"}</TableCell>}
                      {isVisible("directPhone2") && <TableCell className="text-xs">{m.leads?.direct_phone_2 || "—"}</TableCell>}
                      {isVisible("address") && <TableCell className="text-xs">{m.leads?.address || "—"}</TableCell>}
                      {isVisible("city") && <TableCell className="text-xs">{m.leads?.city || "—"}</TableCell>}
                      {isVisible("state") && <TableCell className="text-xs">{m.leads?.state || "—"}</TableCell>}
                      {isVisible("zip") && <TableCell className="text-xs">{m.leads?.zip || "—"}</TableCell>}
                      {isVisible("source") && <TableCell className="text-xs">{m.leads?.source || "—"}</TableCell>}
                      {isVisible("reason") && <TableCell className="text-xs">{m.leads?.reason || "—"}</TableCell>}
                      {isVisible("note") && <TableCell className="text-xs">{m.leads?.note || "—"}</TableCell>}
                      {isVisible("aiScore") && <TableCell className="text-xs">{m.leads?.ai_score ?? "—"}</TableCell>}
                      {isVisible("aiSummary") && <TableCell className="text-xs max-w-[150px] truncate">{m.leads?.ai_summary || "—"}</TableCell>}
                      {isVisible("reached") && <TableCell className="text-xs">{m.leads?.reached || "—"}</TableCell>}
                      {isVisible("interested") && <TableCell className="text-xs">{m.leads?.interested || "—"}</TableCell>}
                      {isVisible("followUp") && <TableCell className="text-xs">{m.leads?.follow_up || "—"}</TableCell>}
                      {isVisible("timePref") && <TableCell className="text-xs">{m.leads?.time_preference || "—"}</TableCell>}
                      {isVisible("consent") && <TableCell className="text-xs">{m.leads?.consent ? "✅" : "❌"}</TableCell>}
                      {viewFields.map(f => <TableCell key={f.id}>{getCustomValue(m.id, f.id) || "—"}</TableCell>)}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : <p className="text-sm text-muted-foreground text-center py-4">No contacts in this list yet. Use Import CSV to add contacts.</p>}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Lists;
