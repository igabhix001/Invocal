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
import type { Lead } from "@/components/LeadsTable";
import type { CallRecord } from "@/hooks/useCalls";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";

const Index = () => {
  const { leads, loading, addLead, importLeads, updateLead, updateLeadLocal, deleteLeads } = useLeads();
  const { fetchCallsForLead } = useCalls();
  const navigate = useNavigate();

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
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowAI(!showAI)}>
        <Sparkles className="h-4 w-4" />
        {showAI ? "Hide AI" : "AI Assistant"}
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
