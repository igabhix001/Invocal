import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useLeads } from "@/hooks/useLeads";
import { useCalls } from "@/hooks/useCalls";
import { useSubAccount } from "@/hooks/useSubAccount";
import { invokeRetellFunction } from "@/lib/retellClient";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Phone, Square, Clock, Users, Bot, CalendarDays } from "lucide-react";
import { useState, useCallback, useRef } from "react";
import { toast } from "sonner";
import { useColumnVisibility, type ColumnDef } from "@/components/ColumnVisibilityToggle";
import ManageFieldsDialog from "@/components/ManageFieldsDialog";

const CAMPAIGN_COLUMNS: ColumnDef[] = [
  { key: "name", label: "Name" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email", defaultVisible: false },
  { key: "companyName", label: "Company", defaultVisible: false },
  { key: "title", label: "Title", defaultVisible: false },
  { key: "status", label: "Status" },
  { key: "consent", label: "Consent" },
  { key: "called", label: "Called" },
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
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const CampaignDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { leads, updateLead, updateLeadLocal } = useLeads();
  const { addCall } = useCalls();
  const { agency, activeSubAccountId } = useSubAccount();
  const { visible: visibleCols, setVisible: setVisibleCols, isVisible } = useColumnVisibility(CAMPAIGN_COLUMNS);

  const [isCalling, setIsCalling] = useState(false);
  const [callStatus, setCallStatus] = useState("");
  const stopRef = useRef(false);

  const { data: campaign, isLoading } = useQuery({
    queryKey: ["campaign", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("campaigns").select("*").eq("id", id!).single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: campaignLeads } = useQuery({
    queryKey: ["campaign-leads", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("campaign_leads").select("*").eq("campaign_id", id!);
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: contactList } = useQuery({
    queryKey: ["contact-list", campaign?.list_id],
    queryFn: async () => {
      const { data, error } = await supabase.from("contact_lists").select("name").eq("id", campaign!.list_id!).single();
      if (error) throw error;
      return data;
    },
    enabled: !!campaign?.list_id,
  });

  const { data: script } = useQuery({
    queryKey: ["call-script", campaign?.script_id],
    queryFn: async () => {
      const { data, error } = await supabase.from("call_scripts").select("name").eq("id", campaign!.script_id!).single();
      if (error) throw error;
      return data;
    },
    enabled: !!campaign?.script_id,
  });

  const clIds = new Set((campaignLeads || []).map((cl) => cl.lead_id));
  const calledIds = new Set((campaignLeads || []).filter((cl) => cl.called).map((cl) => cl.lead_id));
  const queueLeads = leads.filter((l) => clIds.has(l.id));
  const totalLeads = queueLeads.length;
  const calledCount = queueLeads.filter((l) => calledIds.has(l.id)).length;
  const progress = totalLeads > 0 ? Math.round((calledCount / totalLeads) * 100) : 0;

  const makeOutboundCall = useCallback(async (lead: any) => {
    try {
      setCallStatus(`Calling ${lead.firstName} at ${lead.phone}...`);
      const data = await invokeRetellFunction<{ success?: boolean; call?: { transcript?: string; duration_seconds?: number; recording_url?: string } }>(
        "retell-call",
        {
          phone_number: lead.phone,
          agent_id: campaign?.agent_id || undefined,
          metadata: {
            lead_id: lead.id,
            campaign_id: id,
            first_name: lead.firstName,
            last_name: lead.lastName,
            phone: lead.phone,
            reason: lead.reason,
          },
        },
        {
          agencyId: agency?.id || campaign?.agency_id,
          subAccountId: activeSubAccountId || campaign?.sub_account_id,
        },
      );
      const call = data.call || {};
      setCallStatus("");
      return { transcript: call.transcript || "", durationSeconds: call.duration_seconds || 0, recordingUrl: call.recording_url || "" };
    } catch (e: unknown) {
      toast.error(`Failed: ${lead.firstName} — ${e instanceof Error ? e.message : "Failed"}`);
      setCallStatus("");
      return null;
    }
  }, [agency?.id, activeSubAccountId, campaign?.agent_id, campaign?.agency_id, campaign?.sub_account_id, id]);

  const calcIntervalMs = () => {
    if (!campaign) return 1500;
    const start = campaign.schedule_start_time || "09:00";
    const end = campaign.schedule_end_time || "17:00";
    const limit = campaign.daily_call_limit || 50;
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    const totalMinutes = (eh * 60 + em) - (sh * 60 + sm);
    if (totalMinutes <= 0 || limit <= 0) return 1500;
    return Math.max(1500, (totalMinutes * 60 * 1000) / limit);
  };

  const handleStartCalling = useCallback(async () => {
    if (isCalling) {
      stopRef.current = true;
      return;
    }

    // ── 1. Schedule Window Enforcement ─────────────────────────────────────────
    if (campaign?.schedule_days && (campaign.schedule_days as string[]).length > 0) {
      const now = new Date();
      const dayName = now.toLocaleDateString('en-US', { weekday: 'long' });
      const scheduledDays = campaign.schedule_days as string[];
      if (!scheduledDays.includes(dayName)) {
        toast.error(`Campaign is not scheduled for ${dayName}. Allowed days: ${scheduledDays.join(', ')}.`);
        return;
      }
    }
    if (campaign?.schedule_start_time && campaign?.schedule_end_time) {
      const now = new Date();
      const currentTime = now.toTimeString().slice(0, 5); // "HH:MM"
      if (currentTime < campaign.schedule_start_time || currentTime > campaign.schedule_end_time) {
        toast.error(`Outside calling hours. Allowed: ${campaign.schedule_start_time} – ${campaign.schedule_end_time}.`);
        return;
      }
    }
    // ────────────────────────────────────────────────────────────────────────────

    // ── 2. Daily Call Limit Enforcement ─────────────────────────────────────────
    const dailyLimit = campaign?.daily_call_limit ?? 0;
    let callsMadeToday = 0;
    if (dailyLimit > 0) {
      const today = new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
      const { count } = await supabase
        .from('calls')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', `${today}T00:00:00.000Z`)
        .lte('created_at', `${today}T23:59:59.999Z`);
      callsMadeToday = count ?? 0;
      if (callsMadeToday >= dailyLimit) {
        toast.error(`Daily call limit of ${dailyLimit} reached (${callsMadeToday} calls made today).`);
        return;
      }
    }
    // ────────────────────────────────────────────────────────────────────────────

    // ── 3. DNC Prefetch ──────────────────────────────────────────────────────────
    const { data: dncRows } = await supabase.from('dnc_numbers').select('phone');
    const dncSet = new Set(
      (dncRows || []).flatMap((r) => [
        r.phone,
        r.phone.replace(/\D/g, ''),
        '+' + r.phone.replace(/\D/g, ''),
      ])
    );
    const isDNC = (phone: string) =>
      dncSet.has(phone) ||
      dncSet.has(phone.replace(/\D/g, '')) ||
      dncSet.has('+' + phone.replace(/\D/g, ''));
    // ────────────────────────────────────────────────────────────────────────────

    const waitingLeads = queueLeads.filter(
      (l) => !calledIds.has(l.id) && l.status === 'Waiting' && l.consent && !isDNC(l.phone || '')
    );
    const dncSkipped = queueLeads.filter(
      (l) => !calledIds.has(l.id) && l.status === 'Waiting' && l.consent && isDNC(l.phone || '')
    ).length;
    if (dncSkipped > 0) {
      toast.warning(`${dncSkipped} lead(s) skipped — numbers are on the DNC list.`);
    }
    if (waitingLeads.length === 0) {
      toast.info('No consented, non-DNC leads waiting in this campaign.');
      return;
    }

    stopRef.current = false;
    setIsCalling(true);
    const interval = calcIntervalMs();
    toast.success(`Starting calls — ${waitingLeads.length} leads, ~${Math.round(interval / 1000)}s between calls.`);
    let dialedToday = callsMadeToday;

    for (const lead of waitingLeads) {
      if (stopRef.current) { toast.info('Calling stopped.'); break; }

      // ── Daily limit mid-campaign check ─────────────────────────────────────
      if (dailyLimit > 0 && dialedToday >= dailyLimit) {
        toast.warning(`Daily limit of ${dailyLimit} calls reached. Stopping campaign.`);
        break;
      }
      // ── Re-check schedule window mid-campaign ─────────────────────────────
      if (campaign?.schedule_end_time) {
        const currentTime = new Date().toTimeString().slice(0, 5);
        if (currentTime > campaign.schedule_end_time) {
          toast.warning('Calling hours ended. Stopping campaign.');
          break;
        }
      }

      // ── Atomic lead lock: only proceed if we can claim 'Waiting' status ────
      const { count: lockCount } = await supabase
        .from('campaign_leads')
        .update({ called: true })
        .eq('campaign_id', id!)
        .eq('lead_id', lead.id)
        .eq('called', false) // only claim if not already taken by another session
        .select('lead_id', { count: 'exact', head: true });
      if ((lockCount ?? 0) === 0) {
        // Another session already claimed this lead — skip silently
        continue;
      }

      updateLeadLocal(lead.id, { status: 'Calling...' });
      const result = await makeOutboundCall(lead);
      if (result) {
        await updateLead(lead.id, 'status', 'Called');
        await addCall(lead.id, result.transcript, result.durationSeconds, result.recordingUrl);
        toast.success(`✅ Finished call with ${lead.firstName}`);
        dialedToday++;
      } else {
        await updateLead(lead.id, 'status', 'Failed');
        // Unlock so it can be retried if needed
        await supabase
          .from('campaign_leads')
          .update({ called: false })
          .eq('campaign_id', id!)
          .eq('lead_id', lead.id);
      }
      if (stopRef.current) break;
      await sleep(interval);
    }
    setIsCalling(false);
    setCallStatus('');
    qc.invalidateQueries({ queryKey: ['campaign-leads', id] });
    if (!stopRef.current) toast.success('All campaign leads called!');
  }, [isCalling, queueLeads, calledIds, campaign, id, updateLead, updateLeadLocal, addCall, makeOutboundCall, qc]);


  if (isLoading) {
    return (
      <DashboardLayout title="Campaign" subtitle="">
        <div className="flex items-center justify-center p-12">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  if (!campaign) {
    return (
      <DashboardLayout title="Campaign Not Found" subtitle="">
        <div className="p-8 text-center">
          <p className="text-muted-foreground mb-4">This campaign doesn't exist.</p>
          <Button onClick={() => navigate("/campaigns")}>Back to Campaigns</Button>
        </div>
      </DashboardLayout>
    );
  }

  const days = (campaign.schedule_days as string[] | null) || [];

  return (
    <DashboardLayout
      title={campaign.name}
      subtitle="Campaign details & call queue"
      actions={
        <div className="flex items-center gap-2">
          {callStatus && <span className="text-xs text-primary animate-pulse flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{callStatus}</span>}
          <Button variant="outline" size="sm" onClick={() => navigate("/campaigns")}><ArrowLeft className="h-4 w-4 mr-1" />Back</Button>
        </div>
      }
    >
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* Settings summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-start gap-3">
              <Users className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">Contact List</p>
                <p className="font-medium text-sm">{contactList?.name || "None selected"}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-start gap-3">
              <Bot className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">AI Agent</p>
                <p className="font-medium text-sm">{script?.name || "None selected"}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-start gap-3">
              <CalendarDays className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">Schedule</p>
                <p className="font-medium text-sm">{days.join(", ") || "—"}</p>
                <p className="text-xs text-muted-foreground">{campaign.schedule_start_time?.slice(0, 5)} – {campaign.schedule_end_time?.slice(0, 5)}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-start gap-3">
              <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">Daily Limit</p>
                <p className="font-medium text-sm">{campaign.daily_call_limit ?? 50} calls/day</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Progress */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <Badge variant="secondary" className={campaign.status === "Active" ? "bg-green-500/10 text-green-600" : ""}>{campaign.status}</Badge>
                <span className="text-sm text-muted-foreground">{calledCount} / {totalLeads} called</span>
              </div>
              <Button
                size="sm"
                variant={isCalling ? "destructive" : "default"}
                onClick={handleStartCalling}
                disabled={totalLeads === 0}
              >
                {isCalling ? <><Square className="h-4 w-4 mr-1" />Stop Calling</> : <><Phone className="h-4 w-4 mr-1" />Start Calling</>}
              </Button>
            </div>
            <Progress value={progress} className="h-2" />
          </CardContent>
        </Card>

        {/* Call Queue */}
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Call Queue</CardTitle>
            <ManageFieldsDialog columns={CAMPAIGN_COLUMNS} visible={visibleCols} onChange={setVisibleCols} />
          </CardHeader>
          <CardContent>
            {queueLeads.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    {isVisible("name") && <TableHead>Name</TableHead>}
                    {isVisible("phone") && <TableHead>Phone</TableHead>}
                    {isVisible("email") && <TableHead>Email</TableHead>}
                    {isVisible("companyName") && <TableHead>Company</TableHead>}
                    {isVisible("title") && <TableHead>Title</TableHead>}
                    {isVisible("status") && <TableHead>Status</TableHead>}
                    {isVisible("consent") && <TableHead>Consent</TableHead>}
                    {isVisible("called") && <TableHead>Called</TableHead>}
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
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queueLeads.map((lead) => (
                    <TableRow key={lead.id}>
                      {isVisible("name") && <TableCell className="font-medium">{lead.firstName} {lead.lastName}</TableCell>}
                      {isVisible("phone") && <TableCell>{lead.phone}</TableCell>}
                      {isVisible("email") && <TableCell className="text-xs">{lead.email || "—"}</TableCell>}
                      {isVisible("companyName") && <TableCell className="text-xs">{lead.companyName || "—"}</TableCell>}
                      {isVisible("title") && <TableCell className="text-xs">{lead.title || "—"}</TableCell>}
                      {isVisible("status") && <TableCell><Badge variant="outline" className="text-xs">{lead.status}</Badge></TableCell>}
                      {isVisible("consent") && <TableCell>{lead.consent ? "✅" : "❌"}</TableCell>}
                      {isVisible("called") && <TableCell>{calledIds.has(lead.id) ? "✅" : "—"}</TableCell>}
                      {isVisible("website") && <TableCell className="text-xs">{lead.website || "—"}</TableCell>}
                      {isVisible("companyType") && <TableCell className="text-xs">{lead.companyType || "—"}</TableCell>}
                      {isVisible("companyState") && <TableCell className="text-xs">{lead.companyState || "—"}</TableCell>}
                      {isVisible("linkedinUrl") && <TableCell className="text-xs max-w-[120px] truncate">{lead.linkedinUrl || "—"}</TableCell>}
                      {isVisible("directPhone2") && <TableCell className="text-xs">{lead.directPhone2 || "—"}</TableCell>}
                      {isVisible("address") && <TableCell className="text-xs">{(lead as any).address || "—"}</TableCell>}
                      {isVisible("city") && <TableCell className="text-xs">{(lead as any).city || "—"}</TableCell>}
                      {isVisible("state") && <TableCell className="text-xs">{(lead as any).state || "—"}</TableCell>}
                      {isVisible("zip") && <TableCell className="text-xs">{(lead as any).zip || "—"}</TableCell>}
                      {isVisible("source") && <TableCell className="text-xs">{(lead as any).source || "—"}</TableCell>}
                      {isVisible("reason") && <TableCell className="text-xs">{lead.reason || "—"}</TableCell>}
                      {isVisible("note") && <TableCell className="text-xs">{lead.note || "—"}</TableCell>}
                      {isVisible("aiScore") && <TableCell className="text-xs">{(lead as any).aiScore ?? "—"}</TableCell>}
                      {isVisible("aiSummary") && <TableCell className="text-xs max-w-[150px] truncate">{(lead as any).aiSummary || "—"}</TableCell>}
                      {isVisible("reached") && <TableCell className="text-xs">{(lead as any).reached || "—"}</TableCell>}
                      {isVisible("interested") && <TableCell className="text-xs">{(lead as any).interested || "—"}</TableCell>}
                      {isVisible("followUp") && <TableCell className="text-xs">{(lead as any).followUp || "—"}</TableCell>}
                      {isVisible("timePref") && <TableCell className="text-xs">{(lead as any).timePref || "—"}</TableCell>}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">No leads in this campaign. Assign a contact list to populate the queue.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default CampaignDetail;
