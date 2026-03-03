import { useState, useCallback, useRef, useMemo } from "react";
import Sidebar from "@/components/Sidebar";
import LeadsTable from "@/components/LeadsTable";
import LeadsFilter from "@/components/LeadsFilter";
import CsvImport from "@/components/CsvImport";
import AnalyticsBar from "@/components/AnalyticsBar";
import { sampleLeads } from "@/data/sampleLeads";
import type { Lead } from "@/components/LeadsTable";
import { toast } from "sonner";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Index = () => {
  const [leads, setLeads] = useState<Lead[]>(sampleLeads);
  const [isCalling, setIsCalling] = useState(false);
  const [currentCallId, setCurrentCallId] = useState<number | null>(null);
  const stopRef = useRef(false);

  // Filter state
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [consentFilter, setConsentFilter] = useState("all");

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

    const waitingLeads = leads.filter((l) => l.status === "Waiting to be called");

    if (waitingLeads.length === 0) {
      toast.info("No leads waiting to be called.");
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
      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, status: "Calling..." } : l))
      );

      await sleep(2000 + Math.random() * 2000);

      if (stopRef.current) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === lead.id ? { ...l, status: "Waiting to be called" } : l
          )
        );
        toast.info("Calling stopped.");
        break;
      }

      const reached = Math.random() > 0.3 ? "Yes" : "No";
      const interested = reached === "Yes" ? (Math.random() > 0.4 ? "Yes" : "No") : "";

      setLeads((prev) =>
        prev.map((l) =>
          l.id === lead.id
            ? { ...l, status: "Called", reached, interested }
            : l
        )
      );
    }

    setCurrentCallId(null);
    setIsCalling(false);
    if (!stopRef.current) {
      toast.success("All leads have been called!");
    }
  }, [isCalling, leads]);

  const handleImportCsv = useCallback((newLeads: Lead[]) => {
    setLeads(newLeads);
  }, []);

  const handleUpdateLead = useCallback((id: number, field: keyof Lead, value: string) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, [field]: value } : l))
    );
  }, []);

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar onStartCalling={handleStartCalling} isCalling={isCalling} />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Analytics */}
        <AnalyticsBar leads={leads} />

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-4 py-2.5 bg-card border-b border-border">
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

        {/* Table */}
        <LeadsTable
          leads={filteredLeads}
          currentCallId={currentCallId}
          onUpdateLead={handleUpdateLead}
        />
      </div>
    </div>
  );
};

export default Index;
