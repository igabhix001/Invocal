import { useState, useCallback, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import LeadsTable from "@/components/LeadsTable";
import LeadsFilter from "@/components/LeadsFilter";
import CsvImport from "@/components/CsvImport";
import AnalyticsBar from "@/components/AnalyticsBar";
import CallTranscriptDialog from "@/components/CallTranscriptDialog";
import AIChatPanel from "@/components/AIChatPanel";
import { useLeads } from "@/hooks/useLeads";
import { useCalls } from "@/hooks/useCalls";
import { supabase } from "@/integrations/supabase/client";
import type { Lead } from "@/components/LeadsTable";
import type { CallRecord } from "@/hooks/useCalls";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Phone, Sparkles } from "lucide-react";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Index = () => {
  const { leads, loading, addLead, importLeads, updateLead, updateLeadLocal, deleteLeads } = useLeads();
  const { addCall, fetchCallsForLead } = useCalls();
  const navigate = useNavigate();

  const [isCalling, setIsCalling] = useState(false);
  const [currentCallId, setCurrentCallId] = useState<string | null>(null);
  const [callStatus, setCallStatus] = useState<string>("");
  const stopRef = useRef(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [consentFilter, setConsentFilter] = useState("all");

  const [transcriptLead, setTranscriptLead] = useState<Lead | null>(null);
  const [transcriptCalls, setTranscriptCalls] = useState<CallRecord[]>([]);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [showAI, setShowAI] = useState(false);

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      const matchesSearch =
        !search ||
        `${lead.firstName} ${lead.lastName} ${lead.phone} ${lead.reason} ${lead.note}`
          .toLowerCase()
          .includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || lead.status === statusFilter;
      const matchesConsent =
        consentFilter === "all" ||
        (consentFilter === "true" ? lead.consent : !lead.consent);
      return matchesSearch && matchesStatus && matchesConsent;
    });
  }, [leads, search, statusFilter, consentFilter]);

  const makeOutboundCall = useCallback(async (lead: Lead): Promise<{ transcript: string; durationSeconds: number; recordingUrl: string } | null> => {
    try {
      setCallStatus(`Calling ${lead.firstName} at ${lead.phone}...`);

      const { data, error } = await supabase.functions.invoke("retell-call", {
        body: {
          phone_number: lead.phone,
          metadata: {
            lead_id: lead.id,
            first_name: lead.firstName,
            last_name: lead.lastName,
            phone: lead.phone,
            reason: lead.reason,
          },
        },
      });

      if (error || !data?.success) {
        const errorMsg = data?.error || error?.message || "Failed to place call";
        toast.error(`Failed: ${lead.firstName} — ${errorMsg}`);
        setCallStatus("");
        return null;
      }

      const call = data.call;
      setCallStatus("");

      return {
        transcript: call.transcript || "No transcript captured.",
        durationSeconds: call.duration_seconds || 0,
        recordingUrl: call.recording_url || "",
      };
    } catch (err) {
      console.error("Outbound call error:", err);
      setCallStatus("");
      return null;
    }
  }, []);

  const handleStartCalling = useCallback(async () => {
    if (isCalling) {
      stopRef.current = true;
      return;
    }
    stopRef.current = false;
    setIsCalling(true);
    const waitingLeads = leads.filter((l) => l.status === "Waiting to be called" && l.consent);
    if (waitingLeads.length === 0) {
      toast.info("No consented leads waiting to be called.");
      setIsCalling(false);
      return;
    }
    toast.success(`Starting outbound calls — ${waitingLeads.length} leads in queue.`);

    for (const lead of waitingLeads) {
      if (stopRef.current) { toast.info("Calling stopped."); break; }
      setCurrentCallId(lead.id);
      updateLeadLocal(lead.id, { status: "Calling..." });

      const result = await makeOutboundCall(lead);

      if (result) {
        await updateLead(lead.id, "status", "Called");
        await addCall(lead.id, result.transcript, result.durationSeconds, result.recordingUrl);
        toast.success(`✅ Finished call with ${lead.firstName} ${lead.lastName}`);
      } else {
        await updateLead(lead.id, "status", "Failed");
        toast.error(`Failed call with ${lead.firstName}`);
      }

      await sleep(1500);
      if (stopRef.current) { toast.info("Calling stopped."); break; }
    }

    setCurrentCallId(null);
    setCallStatus("");
    setIsCalling(false);
    if (!stopRef.current) toast.success("All leads have been called!");
  }, [isCalling, leads, updateLead, updateLeadLocal, addCall, makeOutboundCall]);

  const handleViewTranscript = useCallback(async (lead: Lead) => {
    const calls = await fetchCallsForLead(lead.id);
    setTranscriptLead(lead);
    setTranscriptCalls(calls);
    setTranscriptOpen(true);
  }, [fetchCallsForLead]);

  if (loading) {
    return (
      <DashboardLayout title="Leads">
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Loading leads...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const headerActions = (
    <div className="flex items-center gap-2">
      {callStatus && (
        <div className="flex items-center gap-1.5 text-xs text-primary animate-pulse">
          <Phone className="h-3.5 w-3.5" />
          <span>{callStatus}</span>
        </div>
      )}
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowAI(!showAI)}>
        <Sparkles className="h-4 w-4" />
        {showAI ? "Hide AI" : "AI Assistant"}
      </Button>
      <Button
        variant={isCalling ? "destructive" : "cta"}
        size="sm"
        className="gap-2"
        onClick={handleStartCalling}
      >
        {isCalling ? (
          <><span className="h-2 w-2 rounded-full bg-destructive-foreground animate-pulse" /> Stop Calling</>
        ) : (
          <><Phone className="h-4 w-4" /> Start Calling</>
        )}
      </Button>
    </div>
  );

  return (
    <DashboardLayout title="Leads" subtitle={`${leads.length} total leads`} actions={headerActions}>
      <AnalyticsBar leads={leads} />
      <div className="flex items-center gap-3 px-4 py-2.5 bg-card border-b border-border flex-wrap">
        <LeadsFilter
          search={search} onSearchChange={setSearch}
          statusFilter={statusFilter} onStatusFilterChange={setStatusFilter}
          consentFilter={consentFilter} onConsentFilterChange={setConsentFilter}
        />
        <CsvImport onImport={(newLeads) => importLeads(newLeads)} />
      </div>

      <div className="flex flex-1 overflow-hidden">
        <LeadsTable
          leads={filteredLeads}
          currentCallId={currentCallId}
          onUpdateLead={(id, field, value) => {
            if (field === "consent") {
              updateLead(id, field, value === "true");
            } else {
              updateLead(id, field, value);
            }
          }}
          onViewTranscript={handleViewTranscript}
          onLeadClick={(lead) => navigate(`/leads/${lead.id}`)}
          onAddLead={(lead) => addLead(lead)}
          onDeleteLeads={deleteLeads}
        />

        {showAI && (
          <div className="w-[380px] h-full shrink-0 border-l border-border">
            <AIChatPanel onClose={() => setShowAI(false)} />
          </div>
        )}
      </div>

      <CallTranscriptDialog open={transcriptOpen} onOpenChange={setTranscriptOpen} lead={transcriptLead} calls={transcriptCalls} />
    </DashboardLayout>
  );
};

export default Index;
