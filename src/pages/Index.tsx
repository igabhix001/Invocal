import { useState, useCallback, useRef, useMemo } from "react";
import Sidebar from "@/components/Sidebar";
import LeadsTable from "@/components/LeadsTable";
import LeadsFilter from "@/components/LeadsFilter";
import CsvImport from "@/components/CsvImport";
import AnalyticsBar from "@/components/AnalyticsBar";
import CallTranscriptDialog from "@/components/CallTranscriptDialog";
import { useLeads } from "@/hooks/useLeads";
import { useCalls } from "@/hooks/useCalls";
import { useAuth } from "@/hooks/useAuth";
import type { Lead } from "@/components/LeadsTable";
import type { CallRecord } from "@/hooks/useCalls";
import { toast } from "sonner";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Simulated call transcripts
const SIMULATED_TRANSCRIPTS = [
  "Agent: Hi, this is your AI assistant calling about {reason}. Is this a good time?\nLead: Yes, go ahead.\nAgent: Great! I wanted to follow up and see if you're still interested.\nLead: Yes, I'd like to schedule something.\nAgent: Perfect, I'll have someone reach out to confirm the details. Thank you!",
  "Agent: Hello, I'm calling regarding {reason}.\nLead: Sorry, I'm not interested right now.\nAgent: No problem at all. Would you like us to follow up at a later date?\nLead: Maybe in a month.\nAgent: Got it, I'll note that down. Have a great day!",
  "Agent: Hi there! Calling about {reason}. Do you have a moment?\n[No answer - voicemail]\nAgent: Hi, this is a message from your dealership. We're calling about {reason}. Please call us back at your convenience. Thank you!",
];

// Sound effect URLs (free, public domain)
const RING_SOUND = "https://cdn.freesound.org/previews/442/442943_1676145-lq.mp3";
const HANGUP_SOUND = "https://cdn.freesound.org/previews/346/346116_4939433-lq.mp3";

const playSound = (url: string) => {
  try {
    const audio = new Audio(url);
    audio.volume = 0.3;
    audio.play().catch(() => {});
    return audio;
  } catch {
    return null;
  }
};

const Index = () => {
  const { leads, loading, importLeads, updateLead, updateLeadLocal } = useLeads();
  const { addCall, fetchCallsForLead } = useCalls();
  const { signOut } = useAuth();

  const [isCalling, setIsCalling] = useState(false);
  const [currentCallId, setCurrentCallId] = useState<string | null>(null);
  const stopRef = useRef(false);

  // Filter state
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [consentFilter, setConsentFilter] = useState("all");

  // Transcript dialog
  const [transcriptLead, setTranscriptLead] = useState<Lead | null>(null);
  const [transcriptCalls, setTranscriptCalls] = useState<CallRecord[]>([]);
  const [transcriptOpen, setTranscriptOpen] = useState(false);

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

    toast.success(`Starting calls — ${waitingLeads.length} leads in queue`);

    for (const lead of waitingLeads) {
      if (stopRef.current) {
        toast.info("Calling stopped.");
        break;
      }

      // Ring sound
      const ringAudio = playSound(RING_SOUND);

      setCurrentCallId(lead.id);
      updateLeadLocal(lead.id, { status: "Calling..." });

      // Simulate call
      const callDuration = 3000 + Math.random() * 3000;
      await sleep(callDuration);

      ringAudio?.pause();

      if (stopRef.current) {
        updateLeadLocal(lead.id, { status: "Waiting to be called" });
        toast.info("Calling stopped.");
        break;
      }

      // Hangup sound
      playSound(HANGUP_SOUND);

      const reached = Math.random() > 0.3 ? "Yes" : "No";
      const interested = reached === "Yes" ? (Math.random() > 0.4 ? "Yes" : "No") : "";

      // Save to DB
      await updateLead(lead.id, "status", "Called");
      await updateLead(lead.id, "reached", reached);
      await updateLead(lead.id, "interested", interested);

      // Generate and save transcript
      const templateIdx = reached === "Yes"
        ? (interested === "Yes" ? 0 : 1)
        : 2;
      const transcript = SIMULATED_TRANSCRIPTS[templateIdx].replace(
        /\{reason\}/g,
        lead.reason || "your inquiry"
      );
      await addCall(lead.id, transcript, Math.round(callDuration / 1000));
    }

    setCurrentCallId(null);
    setIsCalling(false);
    if (!stopRef.current) {
      toast.success("All leads have been called!");
    }
  }, [isCalling, leads, updateLead, updateLeadLocal, addCall]);

  const handleImportCsv = useCallback(
    (newLeads: Omit<Lead, "id">[]) => {
      importLeads(newLeads);
    },
    [importLeads]
  );

  const handleUpdateLead = useCallback(
    (id: string, field: keyof Lead, value: string) => {
      updateLead(id, field, value);
    },
    [updateLead]
  );

  const handleViewTranscript = useCallback(
    async (lead: Lead) => {
      const calls = await fetchCallsForLead(lead.id);
      setTranscriptLead(lead);
      setTranscriptCalls(calls);
      setTranscriptOpen(true);
    },
    [fetchCallsForLead]
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading leads...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background flex-col md:flex-row">
      <Sidebar onStartCalling={handleStartCalling} isCalling={isCalling} onSignOut={signOut} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <AnalyticsBar leads={leads} />
        <div className="flex items-center gap-3 px-4 py-2.5 bg-card border-b border-border flex-wrap">
          <LeadsFilter
            search={search}
            onSearchChange={setSearch}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            consentFilter={consentFilter}
            onConsentFilterChange={setConsentFilter}
          />
          <CsvImport onImport={handleImportCsv} />
        </div>
        <LeadsTable
          leads={filteredLeads}
          currentCallId={currentCallId}
          onUpdateLead={handleUpdateLead}
          onViewTranscript={handleViewTranscript}
        />
      </div>

      <CallTranscriptDialog
        open={transcriptOpen}
        onOpenChange={setTranscriptOpen}
        lead={transcriptLead}
        calls={transcriptCalls}
      />
    </div>
  );
};

export default Index;
