import { useState, useCallback, useRef, useMemo, useEffect } from "react";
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
import { Phone, Sparkles, Volume2, VolumeX } from "lucide-react";
import { RetellWebClient } from "retell-client-js-sdk";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Index = () => {
  const { leads, loading, addLead, importLeads, updateLead, updateLeadLocal, deleteLeads } = useLeads();
  const { addCall, fetchCallsForLead } = useCalls();
  const navigate = useNavigate();

  const [isCalling, setIsCalling] = useState(false);
  const [currentCallId, setCurrentCallId] = useState<string | null>(null);
  const [callStatus, setCallStatus] = useState<string>("");
  const stopRef = useRef(false);
  const retellClientRef = useRef<RetellWebClient | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [consentFilter, setConsentFilter] = useState("all");

  const [transcriptLead, setTranscriptLead] = useState<Lead | null>(null);
  const [transcriptCalls, setTranscriptCalls] = useState<CallRecord[]>([]);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [showAI, setShowAI] = useState(false);

  // Cleanup retell client on unmount
  useEffect(() => {
    return () => {
      if (retellClientRef.current) {
        retellClientRef.current.stopCall();
      }
    };
  }, []);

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

  const makeWebCall = useCallback(async (lead: Lead): Promise<{ transcript: string; durationSeconds: number; recordingUrl: string } | null> => {
    try {
      // Request microphone permission before starting the call
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop()); // Release immediately, SDK will request its own
      } catch (micErr) {
        console.error("Microphone permission denied:", micErr);
        toast.error("Microphone access is required for calls. Please allow microphone access and try again.");
        return null;
      }

      // 1. Get web call access token from our edge function
      const { data, error } = await supabase.functions.invoke("retell-web-call", {
        body: {
          metadata: {
            lead_id: lead.id,
            first_name: lead.firstName,
            last_name: lead.lastName,
            phone: lead.phone,
            reason: lead.reason,
          },
        },
      });

      if (error || !data?.access_token) {
        const errorMsg = data?.error || error?.message || "Failed to create web call";
        toast.error(`Failed: ${lead.firstName} — ${errorMsg}`);
        return null;
      }

      // 2. Create RetellWebClient and start call with browser audio
      return await new Promise<{ transcript: string; durationSeconds: number; recordingUrl: string } | null>((resolve) => {
        try {
          const retellClient = new RetellWebClient();
          retellClientRef.current = retellClient;
          let callTranscript = "";
          let callStartTime = Date.now();

          retellClient.on("call_started", () => {
            setCallStatus("Connected — listening...");
            callStartTime = Date.now();
            toast.success(`📞 Connected to ${lead.firstName} — audio playing through speakers`);
          });

          retellClient.on("call_ended", () => {
            setCallStatus("");
            const durationSeconds = Math.round((Date.now() - callStartTime) / 1000);
            retellClientRef.current = null;
            resolve({
              transcript: callTranscript || "Call ended — no transcript captured.",
              durationSeconds,
              recordingUrl: "",
            });
          });

          retellClient.on("update", (update: any) => {
            if (update.transcript) {
              callTranscript = update.transcript
                .map((entry: any) => `${entry.role === "agent" ? "Agent" : "User"}: ${entry.content}`)
                .join("\n");
            }
          });

          retellClient.on("error", (err: any) => {
            console.error("Retell WebRTC error:", err);
            setCallStatus("");
            retellClientRef.current = null;
            resolve(null);
          });

          retellClient.startCall({
            accessToken: data.access_token,
            sampleRate: 24000,
            emitRawAudioSamples: false,
          }).catch((err: any) => {
            console.error("startCall failed:", err);
            setCallStatus("");
            retellClientRef.current = null;
            resolve(null);
          });

          setCallStatus("Ringing...");
        } catch (innerErr) {
          console.error("RetellWebClient init error:", innerErr);
          retellClientRef.current = null;
          resolve(null);
        }
      });
    } catch (err) {
      console.error("Web call error:", err);
      return null;
    }
  }, []);

  const handleStartCalling = useCallback(async () => {
    if (isCalling) {
      stopRef.current = true;
      // Stop any active web call
      if (retellClientRef.current) {
        retellClientRef.current.stopCall();
      }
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
    toast.success(`Starting calls — ${waitingLeads.length} leads in queue. Audio will play through your speakers.`);

    for (const lead of waitingLeads) {
      if (stopRef.current) { toast.info("Calling stopped."); break; }
      setCurrentCallId(lead.id);
      updateLeadLocal(lead.id, { status: "Calling..." });

      const result = await makeWebCall(lead);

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
  }, [isCalling, leads, updateLead, updateLeadLocal, addCall, makeWebCall]);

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
          <Volume2 className="h-3.5 w-3.5" />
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
