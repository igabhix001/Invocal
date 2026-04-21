import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Mail, Copy, Trash2, Send, Loader2, Users } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useOrgId } from "@/hooks/useOrgId";
import { useState } from "react";
import { toast } from "sonner";

const categories = ["General", "Follow-up", "Welcome", "Promotional", "Nurture", "Re-engagement"];

const EmailTemplates = () => {
  const { user } = useAuth();
  const { orgId } = useOrgId();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("General");

  // Send dialog
  const [sendOpen, setSendOpen] = useState(false);
  const [sendTemplate, setSendTemplate] = useState<any>(null);
  const [sendEmail, setSendEmail] = useState("");
  const [sendName, setSendName] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [leadSearch, setLeadSearch] = useState("");
  
  // Bulk send dialog
  const [bulkSendOpen, setBulkSendOpen] = useState(false);
  const [bulkTemplate, setBulkTemplate] = useState<any>(null);
  const [selectedList, setSelectedList] = useState("");

  const { data: templates } = useQuery({
    queryKey: ["email-templates"],
    queryFn: async () => {
      const { data, error } = await supabase.from("email_templates").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: leads } = useQuery({
    queryKey: ["leads-for-email", leadSearch],
    queryFn: async () => {
      let q = supabase.from("leads").select("id, first_name, last_name, email").not("email", "is", null).not("email", "eq", "").limit(20);
      if (leadSearch) q = q.or(`first_name.ilike.%${leadSearch}%,last_name.ilike.%${leadSearch}%,email.ilike.%${leadSearch}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
    enabled: sendOpen,
  });

  const { data: contactLists } = useQuery({
    queryKey: ["contact-lists"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contact_lists")
        .select("id, name")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: bulkSendOpen,
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = { name, subject, body, category };
      if (editing) {
        const { error } = await supabase.from("email_templates").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("email_templates").insert({ ...payload, user_id: user!.id, org_id: orgId });
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["email-templates"] }); closeDialog(); toast.success(editing ? "Template updated" : "Template created"); },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("email_templates").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["email-templates"] }); toast.success("Template deleted"); },
    onError: (e: any) => toast.error(e.message),
  });

  const duplicate = useMutation({
    mutationFn: async (t: any) => {
      const { error } = await supabase.from("email_templates").insert({ name: `${t.name} (Copy)`, subject: t.subject, body: t.body, category: t.category, user_id: user!.id, org_id: orgId });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["email-templates"] }); toast.success("Template duplicated"); },
    onError: (e: any) => toast.error(e.message),
  });

  const closeDialog = () => { setOpen(false); setEditing(null); setName(""); setSubject(""); setBody(""); setCategory("General"); };
  const openEdit = (t: any) => { setEditing(t); setName(t.name); setSubject(t.subject); setBody(t.body || ""); setCategory(t.category || "General"); setOpen(true); };

  const openSend = (t: any) => { setSendTemplate(t); setSendEmail(""); setSendName(""); setLeadSearch(""); setSendOpen(true); };
  const openBulkSend = (t: any) => { setBulkTemplate(t); setSelectedList(""); setBulkSendOpen(true); };

  const handleSendEmail = async () => {
    if (!sendEmail.trim() || !sendTemplate) return;
    setIsSending(true);

    const { data, error } = await supabase.functions.invoke("send-email", {
      body: {
        to_email: sendEmail.trim(),
        to_name: sendName.trim(),
        subject: sendTemplate.subject,
        body: sendTemplate.body || "",
        template_id: sendTemplate.id,
      },
    });

    if (error || data?.error) {
      toast.error(data?.error || "Failed to send email");
    } else {
      toast.success("Email sent successfully");
      qc.invalidateQueries({ queryKey: ["email-templates"] });
      setSendOpen(false);
    }
    setIsSending(false);
  };

  const selectLead = (lead: any) => {
    setSendEmail(lead.email);
    setSendName(`${lead.first_name} ${lead.last_name}`);
  };

  const handleBulkSend = async () => {
    if (!selectedList || !bulkTemplate) return;
    setIsSending(true);

    const { data, error } = await supabase.functions.invoke("send-bulk-email", {
      body: {
        list_id: selectedList,
        template_id: bulkTemplate.id,
        subject: bulkTemplate.subject,
      },
    });

    if (error || data?.error) {
      toast.error(data?.error || "Failed to send bulk emails");
    } else {
      toast.success(data?.message || `Sent ${data?.sent || 0} emails successfully`);
      qc.invalidateQueries({ queryKey: ["email-templates"] });
      setBulkSendOpen(false);
    }
    setIsSending(false);
  };

  const allTemplates = templates || [];
  const totalSends = allTemplates.reduce((s, t) => s + (t.sends_count || 0), 0);
  const avgOpen = allTemplates.length ? (allTemplates.reduce((s, t) => s + Number(t.open_rate || 0), 0) / allTemplates.length).toFixed(0) : "0";

  return (
    <DashboardLayout title="Email Templates" subtitle="Manage email templates" actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />New Template</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Templates", v: String(allTemplates.length) }, { l: "Emails Sent", v: String(totalSends) }, { l: "Avg Open Rate", v: `${avgOpen}%` }, { l: "Active", v: String(allTemplates.filter(t => t.is_active).length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        {allTemplates.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allTemplates.map(t => (
              <Card key={t.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-primary" /><p className="font-medium text-sm">{t.name}</p></div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => del.mutate(t.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                  <p className="text-xs text-muted-foreground">{t.subject}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">{t.category}</Badge>
                    <Badge variant="secondary" className={t.is_active ? "bg-green-500/10 text-green-600 text-xs" : "text-xs"}>{t.is_active ? "Active" : "Draft"}</Badge>
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{t.sends_count} sends</span><span>{Number(t.open_rate || 0).toFixed(0)}% open rate</span>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => openEdit(t)}>Edit</Button>
                    <Button size="sm" variant="default" className="text-xs" onClick={() => openSend(t)}><Send className="h-3.5 w-3.5 mr-1" />Send</Button>
                    <Button size="sm" variant="secondary" className="text-xs" onClick={() => openBulkSend(t)}><Users className="h-3.5 w-3.5 mr-1" />Bulk</Button>
                    <Button size="sm" variant="ghost" className="text-xs" onClick={() => duplicate.mutate(t)}><Copy className="h-3.5 w-3.5" /></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No email templates yet</CardContent></Card>}
      </div>

      {/* Edit/Create Dialog */}
      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Template" : "New Template"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Template name" /></div>
            <div className="space-y-2"><Label>Subject</Label><Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Email subject" /></div>
            <div className="space-y-2"><Label>Category</Label>
              <Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-2"><Label>Body</Label><Textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Email body content..." rows={5} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={() => save.mutate()} disabled={!name.trim() || !subject.trim() || save.isPending}>{editing ? "Save" : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Send Dialog */}
      <Dialog open={sendOpen} onOpenChange={setSendOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Send "{sendTemplate?.name}"</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Search Lead</Label>
              <Input value={leadSearch} onChange={(e) => setLeadSearch(e.target.value)} placeholder="Search by name or email..." />
              {leads && leads.length > 0 && (
                <div className="border rounded-md max-h-32 overflow-auto">
                  {leads.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => selectLead(l)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 flex justify-between"
                    >
                      <span>{l.first_name} {l.last_name}</span>
                      <span className="text-muted-foreground">{l.email}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-2"><Label>Recipient Name</Label><Input value={sendName} onChange={(e) => setSendName(e.target.value)} placeholder="John Doe" /></div>
            <div className="space-y-2"><Label>Recipient Email</Label><Input value={sendEmail} onChange={(e) => setSendEmail(e.target.value)} placeholder="john@example.com" type="email" /></div>
            <div className="text-xs text-muted-foreground">
              Subject: <span className="font-medium">{sendTemplate?.subject}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendOpen(false)}>Cancel</Button>
            <Button onClick={handleSendEmail} disabled={!sendEmail.trim() || isSending}>
              {isSending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
              Send Email
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Send Dialog */}
      <Dialog open={bulkSendOpen} onOpenChange={setBulkSendOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Send "{bulkTemplate?.name}" to Contact List</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Select Contact List</Label>
              <Select value={selectedList} onValueChange={setSelectedList}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a contact list" />
                </SelectTrigger>
                <SelectContent>
                  {contactLists?.map((list) => (
                    <SelectItem key={list.id} value={list.id}>
                      {list.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="text-xs text-muted-foreground space-y-1">
              <p>Subject: <span className="font-medium">{bulkTemplate?.subject}</span></p>
              <p className="text-orange-600">⚠️ This will send emails to all contacts with email addresses in the selected list.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkSendOpen(false)}>Cancel</Button>
            <Button onClick={handleBulkSend} disabled={!selectedList || isSending}>
              {isSending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Users className="h-4 w-4 mr-1" />}
              Send to List
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default EmailTemplates;
