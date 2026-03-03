import { useState, useCallback, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import LeadsTable from "@/components/LeadsTable";
import LeadsFilter from "@/components/LeadsFilter";
import CsvImport from "@/components/CsvImport";
import AnalyticsBar from "@/components/AnalyticsBar";
import CallTranscriptDialog from "@/components/CallTranscriptDialog";
import { useLeads } from "@/hooks/useLeads";
import { useCalls } from "@/hooks/useCalls";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Lead } from "@/components/LeadsTable";
import type { CallRecord } from "@/hooks/useCalls";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Phone } from "lucide-react";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Index = () => {
  const { leads, loading, importLeads, updateLead, updateLeadLocal } = useLeads();
  const { addCall, fetchCallsForLead } = useCalls();
  const navigate = useNavigate();

  const [isCalling, setIsCalling] = useState(false);
  const [currentCallId, setCurrentCallId] = useState<string | null>(null);
  const stopRef = useRef(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [consentFilter, setConsentFilter] = useState("all");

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

      setCurrentCallId(lead.id);
      updateLeadLocal(lead.id, { status: "Calling..." });

      try {
        const { data, error } = await supabase.functions.invoke("retell-call", {
          body: {
            phone_number: lead.phone,
            metadata: {
              lead_id: lead.id,
              first_name: lead.firstName,
              last_name: lead.lastName,
              reason: lead.reason,
            },
          },
        });

        if (error || !data?.success) {
          const errorMsg = data?.error || error?.message || "Call failed";
          console.error("Call error:", errorMsg);
          await updateLead(lead.id, "status", "Failed");
          toast.error(`Failed: ${lead.firstName} — ${errorMsg}`);
          continue;
        }

        await updateLead(lead.id, "status", "Called");

        const callData = data.call || {};
        await addCall(lead.id, callData.transcript || "", callData.duration_seconds || 0);

        toast.success(`Called ${lead.firstName} ${lead.lastName}`);
      } catch (err) {
        console.error("Call error:", err);
        await updateLead(lead.id, "status", "Failed");
        toast.error(`Error calling ${lead.firstName}`);
      }

      await sleep(1000);

      if (stopRef.current) {
        toast.info("Calling stopped.");
        break;
      }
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

  const handleLeadClick = useCallback(
    (lead: Lead) => {
      navigate(`/leads/${lead.id}`);
    },
    [navigate]
  );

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

  const callingButton = (
    <Button
      variant={isCalling ? "destructive" : "cta"}
      size="sm"
      className="gap-2"
      onClick={handleStartCalling}
    >
      {isCalling ? (
        <>
          <span className="h-2 w-2 rounded-full bg-destructive-foreground animate-pulse" />
          Stop Calling
        </>
      ) : (
        <>
          <Phone className="h-4 w-4" />
          Start Calling
        </>
      )}
    </Button>
  );

  return (
    <DashboardLayout
      title="Leads"
      subtitle={`${leads.length} total leads`}
      actions={callingButton}
    >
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
        onLeadClick={handleLeadClick}
      />

      <CallTranscriptDialog
        open={transcriptOpen}
        onOpenChange={setTranscriptOpen}
        lead={transcriptLead}
        calls={transcriptCalls}
      />
    </DashboardLayout>
  );
};

export default Index;
