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
import { Plus, Play, Pause, Pencil, Trash2, Phone } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLeads } from "@/hooks/useLeads";
import { useCalls } from "@/hooks/useCalls";
import { useState, useCallback, useRef } from "react";
import { toast } from "sonner";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const statusColor: Record<string, string> = {
  Active: "bg-green-500/10 text-green-600", Paused: "bg-yellow-500/10 text-yellow-600",
  Completed: "bg-primary/10 text-primary", Draft: "bg-muted text-muted-foreground",
};

const Campaigns = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { leads, updateLead, updateLeadLocal } = useLeads();
  const { addCall } = useCalls();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("Draft");

  // Calling state
  const [isCalling, setIsCalling] = useState(false);
  const [callingCampaignId, setCallingCampaignId] = useState<string | null>(null);
  const [callStatus, setCallStatus] = useState("");
  const stopRef = useRef(false);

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

  const makeOutboundCall = useCallback(async (lead: any) => {
    try {
      setCallStatus(`Calling ${lead.firstName} at ${lead.phone}...`);
      const { data, error } = await supabase.functions.invoke("retell-call", {
        body: {
          phone_number: lead.phone,
          metadata: { lead_id: lead.id, first_name: lead.firstName, last_name: lead.lastName, phone: lead.phone, reason: lead.reason },
        },
      });
      if (error || !data?.success) {
        toast.error(`Failed: ${lead.firstName} — ${data?.error || error?.message || "Failed"}`);
        setCallStatus("");
        return null;
      }
      const call = data.call;
      setCallStatus("");
      return { transcript: call.transcript || "", durationSeconds: call.duration_seconds || 0, recordingUrl: call.recording_url || "" };
    } catch (err) {
      setCallStatus("");
      return null;
    }
  }, []);

  const handleStartCalling = useCallback(async (campaignId: string) => {
    if (isCalling) { stopRef.current = true; return; }
    const cls = (campaignLeads || []).filter(cl => cl.campaign_id === campaignId);
    const campaignLeadIds = cls.map(cl => cl.lead_id);
    const waitingLeads = leads.filter(l => campaignLeadIds.includes(l.id) && l.status === "Waiting to be called" && l.consent);
    if (waitingLeads.length === 0) { toast.info("No consented leads waiting in this campaign."); return; }

    stopRef.current = false;
    setIsCalling(true);
    setCallingCampaignId(campaignId);
    toast.success(`Starting calls — ${waitingLeads.length} leads in queue.`);

    for (const lead of waitingLeads) {
      if (stopRef.current) { toast.info("Calling stopped."); break; }
      updateLeadLocal(lead.id, { status: "Calling..." });
      const result = await makeOutboundCall(lead);
      if (result) {
        await updateLead(lead.id, "status", "Called");
        await addCall(lead.id, result.transcript, result.durationSeconds, result.recordingUrl);
        await supabase.from("campaign_leads").update({ called: true }).eq("campaign_id", campaignId).eq("lead_id", lead.id);
        toast.success(`✅ Finished call with ${lead.firstName}`);
      } else {
        await updateLead(lead.id, "status", "Failed");
      }
      await sleep(1500);
      if (stopRef.current) break;
    }
    setIsCalling(false);
    setCallingCampaignId(null);
    setCallStatus("");
    qc.invalidateQueries({ queryKey: ["campaign-leads"] });
    if (!stopRef.current) toast.success("All campaign leads called!");
  }, [isCalling, campaignLeads, leads, updateLead, updateLeadLocal, addCall, makeOutboundCall, qc]);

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
    <DashboardLayout title="Campaigns" subtitle="Manage calling campaigns" actions={
      <div className="flex items-center gap-2">
        {callStatus && <span className="text-xs text-primary animate-pulse flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{callStatus}</span>}
        <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />New Campaign</Button>
      </div>
    }>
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
                          <Button
                            variant={isCalling && callingCampaignId === c.id ? "destructive" : "default"}
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleStartCalling(c.id)}
                            disabled={c.totalLeads === 0 || (isCalling && callingCampaignId !== c.id)}
                            title={c.totalLeads === 0 ? "Add leads to campaign first" : isCalling && callingCampaignId === c.id ? "Stop calling" : "Start calling"}
                          >
                            <Phone className="h-4 w-4" />
                          </Button>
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
