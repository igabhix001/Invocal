import { useState, useCallback, useRef } from "react";
import Sidebar from "@/components/Sidebar";
import LeadsTable from "@/components/LeadsTable";
import { sampleLeads } from "@/data/sampleLeads";
import type { Lead } from "@/components/LeadsTable";
import { toast } from "sonner";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Index = () => {
  const [leads, setLeads] = useState<Lead[]>(sampleLeads);
  const [isCalling, setIsCalling] = useState(false);
  const [currentCallId, setCurrentCallId] = useState<number | null>(null);
  const stopRef = useRef(false);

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

      // Set status to "Calling..."
      setCurrentCallId(lead.id);
      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, status: "Calling..." } : l))
      );

      // Simulate call duration
      await sleep(2000 + Math.random() * 2000);

      if (stopRef.current) {
        // Revert current lead if stopped mid-call
        setLeads((prev) =>
          prev.map((l) =>
            l.id === lead.id ? { ...l, status: "Waiting to be called" } : l
          )
        );
        toast.info("Calling stopped.");
        break;
      }

      // Resolve call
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

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar onStartCalling={handleStartCalling} isCalling={isCalling} />
      <LeadsTable leads={leads} currentCallId={currentCallId} />
    </div>
  );
};

export default Index;
