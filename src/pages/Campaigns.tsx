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
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Play, Pause, Pencil, Trash2, AlertCircle } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useSubAccount } from "@/hooks/useSubAccount";
import { invokeRetellFunction } from "@/lib/retellClient";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const statusColor: Record<string, string> = {
  Active: "bg-green-500/10 text-green-600",
  Paused: "bg-yellow-500/10 text-yellow-600",
  Completed: "bg-primary/10 text-primary",
  Draft: "bg-muted text-muted-foreground",
};

const ALL_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const Campaigns = () => {
  const { user } = useAuth();
  const { agency, activeSubAccountId } = useSubAccount();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("Draft");
  const [listId, setListId] = useState<string>("");
  const [scriptId, setScriptId] = useState<string>("");
  const [agentId, setAgentId] = useState<string>("");
  const [scheduleDays, setScheduleDays] = useState<string[]>(["Mon", "Tue", "Wed", "Thu", "Fri"]);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [dailyLimit, setDailyLimit] = useState(50);

  const { data: campaigns, isError, refetch } = useQuery({
    queryKey: ["campaigns", activeSubAccountId],
    queryFn: async () => {
      let q = supabase.from("campaigns").select("*").order("created_at", { ascending: false });
      if (activeSubAccountId) q = q.eq("sub_account_id", activeSubAccountId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const { data: campaignLeads } = useQuery({
    queryKey: ["campaign-leads", activeSubAccountId],
    queryFn: async () => {
      const { data, error } = await supabase.from("campaign_leads").select("*");
      if (error) throw error;
      return data;
    },
  });

  const { data: contactLists } = useQuery({
    queryKey: ["contact-lists", activeSubAccountId],
    queryFn: async () => {
      let q = supabase.from("contact_lists").select("*").order("name");
      if (activeSubAccountId) q = q.eq("sub_account_id", activeSubAccountId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const { data: scripts } = useQuery({
    queryKey: ["call-scripts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("call_scripts").select("*").eq("is_active", true).order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: retellAgents } = useQuery({
    queryKey: ["retell-live-agents", agency?.id, activeSubAccountId],
    queryFn: async () => {
      try {
        const data = await invokeRetellFunction<{ agents?: Array<{ agent_id: string; agent_name: string; version?: number }> }>(
          "retell-list-agents",
          {},
          { agencyId: agency?.id, subAccountId: activeSubAccountId },
        );
        const agents = data?.agents || [];
        const map = new Map<string, (typeof agents)[0]>();
        agents.forEach((a) => {
          const existing = map.get(a.agent_id);
          if (!existing || (a.version || 0) > (existing.version || 0)) map.set(a.agent_id, a);
        });
        return Array.from(map.values());
      } catch {
        return [];
      }
    },
  });

  const syncCampaignLeads = async (campaignId: string, newListId: string | null) => {
    if (!newListId) return;
    const { data: members } = await supabase.from("list_members").select("lead_id").eq("list_id", newListId);
    if (!members || members.length === 0) return;
    const { data: existing } = await supabase.from("campaign_leads").select("lead_id").eq("campaign_id", campaignId);
    const existingIds = new Set((existing || []).map((e) => e.lead_id));
    const newRows = members.filter((m) => !existingIds.has(m.lead_id)).map((m) => ({ campaign_id: campaignId, lead_id: m.lead_id }));
    if (newRows.length > 0) {
      await supabase.from("campaign_leads").insert(newRows);
    }
  };

  const save = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        name,
        status,
        list_id: listId || null,
        script_id: scriptId || null,
        agent_id: agentId && agentId !== "_none" ? agentId : null,
        schedule_days: scheduleDays,
        schedule_start_time: startTime,
        schedule_end_time: endTime,
        daily_call_limit: dailyLimit,
      };
      if (editing) {
        const { error } = await supabase.from("campaigns").update(payload).eq("id", editing.id);
        if (error) throw error;
        if (listId && listId !== editing.list_id) await syncCampaignLeads(editing.id, listId);
      } else {
        payload.user_id = user!.id;
        if (activeSubAccountId) payload.sub_account_id = activeSubAccountId;
        if (agency?.id) payload.agency_id = agency.id;
        const { data, error } = await supabase.from("campaigns").insert(payload as any).select().single();
        if (error) throw error;
        if (listId && data) await syncCampaignLeads(data.id, listId);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["campaigns"] });
      qc.invalidateQueries({ queryKey: ["campaign-leads"] });
      closeDialog();
      toast.success(editing ? "Campaign updated" : "Campaign created");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("campaigns").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["campaigns"] });
      toast.success("Campaign deleted");
    },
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

  const runCampaign = useMutation({
    mutationFn: async (campaignId: string) => {
      return await invokeRetellFunction<{ called_count: number; failed_count: number }>(
        "run-campaign",
        { campaign_id: campaignId },
        { agencyId: agency?.id, subAccountId: activeSubAccountId },
      );
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["campaigns"] });
      qc.invalidateQueries({ queryKey: ["campaign-leads"] });
      toast.success(`Server-side run: ${data.called_count} called, ${data.failed_count} failed`);
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed to run campaign"),
  });

  const closeDialog = () => {
    setOpen(false);
    setEditing(null);
    setName("");
    setStatus("Draft");
    setListId("");
    setScriptId("");
    setAgentId("");
    setScheduleDays(["Mon", "Tue", "Wed", "Thu", "Fri"]);
    setStartTime("09:00");
    setEndTime("17:00");
    setDailyLimit(50);
  };

  const openEdit = (c: any) => {
    setEditing(c);
    setName(c.name);
    setStatus(c.status);
    setListId(c.list_id || "");
    setScriptId(c.script_id || "");
    setAgentId(c.agent_id || "");
    setScheduleDays(c.schedule_days || ["Mon", "Tue", "Wed", "Thu", "Fri"]);
    setStartTime(c.schedule_start_time || "09:00");
    setEndTime(c.schedule_end_time || "17:00");
    setDailyLimit(c.daily_call_limit || 50);
    setOpen(true);
  };

  const toggleDay = (day: string) => {
    setScheduleDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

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

  if (isError) return (
    <DashboardLayout title="Campaigns" subtitle="Manage calling campaigns">
      <div className="flex flex-col items-center justify-center p-12 gap-4">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <p className="text-muted-foreground">Failed to load data. Please try again.</p>
        <Button variant="outline" onClick={() => refetch()}>Retry</Button>
      </div>
    </DashboardLayout>
  );

  return (
    <DashboardLayout title="Campaigns" subtitle="Manage calling campaigns" actions={
      <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />New Campaign</Button>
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
                    <TableRow key={c.id} className="cursor-pointer" onClick={() => navigate(`/campaigns/${c.id}`)}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell><Badge variant="secondary" className={statusColor[c.status] || ""}>{c.status}</Badge></TableCell>
                      <TableCell>{c.totalLeads}</TableCell><TableCell>{c.called}</TableCell><TableCell>{c.converted}</TableCell>
                      <TableCell><div className="flex items-center gap-2"><Progress value={c.progress} className="w-20 h-2" /><span className="text-xs text-muted-foreground">{c.progress}%</span></div></TableCell>
                      <TableCell>
                        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button variant="outline" size="sm" onClick={() => runCampaign.mutate(c.id)}>Run Server-Side</Button>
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
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit Campaign" : "New Campaign"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Campaign name" /></div>
            <div className="space-y-2"><Label>Status</Label>
              <Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Draft">Draft</SelectItem><SelectItem value="Active">Active</SelectItem><SelectItem value="Paused">Paused</SelectItem><SelectItem value="Completed">Completed</SelectItem></SelectContent></Select>
            </div>
            <div className="space-y-2"><Label>Contact List</Label>
              <Select value={listId} onValueChange={setListId}><SelectTrigger><SelectValue placeholder="Select a list" /></SelectTrigger><SelectContent>
                {contactLists?.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
              </SelectContent></Select>
            </div>
            <div className="space-y-2"><Label>Retell AI Agent</Label>
              <Select value={agentId} onValueChange={setAgentId}><SelectTrigger><SelectValue placeholder="Select a Retell agent" /></SelectTrigger><SelectContent>
                {(retellAgents || []).map(a => <SelectItem key={a.agent_id} value={a.agent_id}>{a.agent_name || a.agent_id}</SelectItem>)}
                {(!retellAgents || retellAgents.length === 0) && <SelectItem value="_none" disabled>No agents found</SelectItem>}
              </SelectContent></Select>
            </div>
            <div className="space-y-2"><Label>Call Script (optional)</Label>
              <Select value={scriptId} onValueChange={setScriptId}><SelectTrigger><SelectValue placeholder="Select a script" /></SelectTrigger><SelectContent>
                {scripts?.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent></Select>
            </div>
            <div className="space-y-2">
              <Label>Schedule Days</Label>
              <div className="flex flex-wrap gap-2">
                {ALL_DAYS.map(day => (
                  <label key={day} className="flex items-center gap-1.5 text-sm cursor-pointer">
                    <Checkbox checked={scheduleDays.includes(day)} onCheckedChange={() => toggleDay(day)} />
                    {day}
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Start Time</Label><Input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} /></div>
              <div className="space-y-2"><Label>End Time</Label><Input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} /></div>
            </div>
            <div className="space-y-2"><Label>Daily Call Limit</Label><Input type="number" min={1} value={dailyLimit} onChange={e => setDailyLimit(Number(e.target.value))} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>{editing ? "Save" : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Campaigns;
