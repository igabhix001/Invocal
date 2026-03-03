import { useState, useCallback } from "react";
import Sidebar from "@/components/Sidebar";
import LeadsTable from "@/components/LeadsTable";
import { sampleLeads } from "@/data/sampleLeads";
import type { Lead } from "@/components/LeadsTable";
import { toast } from "sonner";

const Index = () => {
  const [leads, setLeads] = useState<Lead[]>(sampleLeads);
  const [isCalling, setIsCalling] = useState(false);

  const handleStartCalling = useCallback(() => {
    if (isCalling) return;
    setIsCalling(true);
    toast.success("Agent started calling leads...");

    // Simulate calling leads one by one
    const waitingLeads = leads.filter((l) => l.status === "Waiting to be called");
    let delay = 0;

    waitingLeads.forEach((lead, i) => {
      delay += 1500 + Math.random() * 2000;
      setTimeout(() => {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === lead.id
              ? {
                  ...l,
                  status: "Called",
                  reached: Math.random() > 0.3 ? "Yes" : "No",
                  interested: Math.random() > 0.4 ? "Yes" : "No",
                }
              : l
          )
        );

        if (i === waitingLeads.length - 1) {
          setIsCalling(false);
          toast.success("All leads have been called!");
        }
      }, delay);
    });

    if (waitingLeads.length === 0) {
      setIsCalling(false);
      toast.info("No leads waiting to be called.");
    }
  }, [isCalling, leads]);

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar onStartCalling={handleStartCalling} isCalling={isCalling} />
      <LeadsTable leads={leads} />
    </div>
  );
};

export default Index;
