import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useSubAccount } from "@/hooks/useSubAccount";
import { invokeRetellFunction } from "@/lib/retellClient";
import DashboardLayout from "@/components/DashboardLayout";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Phone, MessageSquare, Calendar, Activity, Sparkles, Inbox } from "lucide-react";
import type { CallRecord } from "@/hooks/useCalls";

import LeadSidebar from "@/components/lead-detail/LeadSidebar";
import ActivityTab from "@/components/lead-detail/ActivityTab";
import CallsTab from "@/components/lead-detail/CallsTab";
import SmsTab from "@/components/lead-detail/SmsTab";
import CalendarTab from "@/components/lead-detail/CalendarTab";
import AiTab from "@/components/lead-detail/AiTab";
import { OmnichannelInbox } from "@/components/lead-detail/OmnichannelInbox";

const LeadDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [lead, setLead] = useState<any>(null);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("activity");

  const fetchLead = useCallback(async () => {
    if (!id) return;
    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !data) {
      toast.error("Lead not found");
      navigate("/");
      return;
    }
    setLead(data);

    const { data: callData } = await supabase
      .from("calls")
      .select("*")
      .eq("lead_id", id)
      .order("created_at", { ascending: false });

    setCalls(
      (callData || []).map((r) => ({
        id: r.id,
        leadId: r.lead_id,
        transcript: r.transcript || "",
        recordingUrl: r.recording_url || "",
        durationSeconds: r.duration_seconds || 0,
        createdAt: r.created_at,
      }))
    );
    setLoading(false);
  }, [id, navigate]);

  useEffect(() => { fetchLead(); }, [fetchLead]);

  const handleDelete = async () => {
    if (!id) return;
    if (!confirm("Are you sure you want to delete this lead?")) return;
    const { error } = await supabase.from("leads").delete().eq("id", id);
    if (error) { toast.error("Failed to delete"); return; }
    toast.success("Lead deleted");
    navigate("/");
  };

  const { agency, activeSubAccountId } = useSubAccount();

  const handleCall = async () => {
    if (!lead?.phone) return;
    try {
      await invokeRetellFunction(
        "retell-call",
        {
          phone_number: lead.phone,
          metadata: { lead_id: lead.id },
        },
        { agencyId: agency?.id, subAccountId: activeSubAccountId },
      );
      toast.success("Call initiated!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to initiate call");
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Contact">
        <div className="flex flex-1 items-center justify-center">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  if (!lead) return null;

  return (
    <DashboardLayout title={`${lead.first_name} ${lead.last_name}`} subtitle={lead.phone}>
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <LeadSidebar
          lead={lead}
          setLead={setLead}
          onCall={handleCall}
          onText={() => setActiveTab("sms")}
          onSchedule={() => setActiveTab("calendar")}
          onDelete={handleDelete}
        />

        {/* Right Tabbed Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
            <div className="border-b border-border px-4">
              <TabsList className="bg-transparent h-11 gap-1">
                <TabsTrigger value="activity" className="gap-1.5 data-[state=active]:bg-muted">
                  <Activity className="h-3.5 w-3.5" /> Activity
                </TabsTrigger>
                <TabsTrigger value="calls" className="gap-1.5 data-[state=active]:bg-muted">
                  <Phone className="h-3.5 w-3.5" /> Calls ({calls.length})
                </TabsTrigger>
                <TabsTrigger value="sms" className="gap-1.5 data-[state=active]:bg-muted">
                  <MessageSquare className="h-3.5 w-3.5" /> SMS
                </TabsTrigger>
                <TabsTrigger value="calendar" className="gap-1.5 data-[state=active]:bg-muted">
                  <Calendar className="h-3.5 w-3.5" /> Calendar
                </TabsTrigger>
                <TabsTrigger value="ai" className="gap-1.5 data-[state=active]:bg-muted">
                  <Sparkles className="h-3.5 w-3.5" /> AI
                </TabsTrigger>
                <TabsTrigger value="inbox" className="gap-1.5 data-[state=active]:bg-muted">
                  <Inbox className="h-3.5 w-3.5" /> Inbox
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="activity" className="flex-1 overflow-y-auto p-4 mt-0">
              <ActivityTab leadId={lead.id} />
            </TabsContent>
            <TabsContent value="calls" className="flex-1 overflow-y-auto p-4 mt-0">
              <CallsTab calls={calls} lead={lead} setLead={setLead} />
            </TabsContent>
            <TabsContent value="sms" className="flex-1 overflow-hidden mt-0">
              <SmsTab leadId={lead.id} leadPhone={lead.phone} />
            </TabsContent>
            <TabsContent value="calendar" className="flex-1 overflow-y-auto p-4 mt-0">
              <CalendarTab leadId={lead.id} />
            </TabsContent>
            <TabsContent value="ai" className="flex-1 overflow-y-auto p-4 mt-0">
              <AiTab lead={lead} setLead={setLead} />
            </TabsContent>
            <TabsContent value="inbox" className="flex-1 overflow-y-auto p-4 mt-0">
              <OmnichannelInbox leadId={lead.id} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default LeadDetail;
