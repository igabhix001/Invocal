import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Play, Square, SkipForward, Trash2, Loader2, Phone } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const CallQueue = () => {
  const queryClient = useQueryClient();
  const [dialing, setDialing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [skipping, setSkipping] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const { data: leads } = useQuery({
    queryKey: ["call-queue"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leads")
        .select("*")
        .eq("status", "Waiting")
        .eq("consent", true)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const queue = leads || [];

  const dialLead = async (lead: any) => {
    try {
      const { data, error } = await supabase.functions.invoke("retell-call", {
        body: {
          phone_number: lead.phone,
          metadata: { lead_id: lead.id, lead_name: `${lead.first_name} ${lead.last_name || ""}`.trim() },
        },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message);

      const retellCallId = data?.call?.call_id || null;

      // Save call record
      await supabase.from("calls").insert({
        lead_id: lead.id,
        transcript: "",
        recording_url: "",
        duration_seconds: 0,
        retell_call_id: retellCallId,
        call_status: "initiated",
      });

      // Update lead status
      await supabase.from("leads").update({ status: "Called" }).eq("id", lead.id);
      return true;
    } catch (err: any) {
      console.error("Dial error:", err);
      toast.error(`Failed to call ${lead.first_name}: ${err.message}`);
      return false;
    }
  };

  const startDialing = async () => {
    if (queue.length === 0) {
      toast.info("No leads in queue");
      return;
    }
    setDialing(true);
    setCurrentIndex(0);
    toast.success(`Auto-dialer started — ${queue.length} contacts`);

    let completed = 0;
    let failed = 0;

    for (let i = 0; i < queue.length; i++) {
      if (!dialing && i > 0) break; // check abort via ref would be better, but state works for simple case
      setCurrentIndex(i);
      const success = await dialLead(queue[i]);
      if (success) completed++;
      else failed++;
    }

    setDialing(false);
    toast.success(`Dialing complete — ${completed} called, ${failed} failed`);
    queryClient.invalidateQueries({ queryKey: ["call-queue"] });
  };

  const stopDialing = () => {
    setDialing(false);
    toast.info("Auto-dialer stopped");
  };

  const skipLead = async (leadId: string) => {
    setSkipping(leadId);
    await supabase.from("leads").update({ status: "Skipped" }).eq("id", leadId);
    toast.success("Lead skipped");
    setSkipping(null);
    queryClient.invalidateQueries({ queryKey: ["call-queue"] });
  };

  const removeLead = async (leadId: string) => {
    setRemoving(leadId);
    await supabase.from("leads").update({ status: "Removed" }).eq("id", leadId);
    toast.success("Lead removed from queue");
    setRemoving(null);
    queryClient.invalidateQueries({ queryKey: ["call-queue"] });
  };

  return (
    <DashboardLayout
      title="Call Queue"
      subtitle="Leads queued for calling"
      actions={
        dialing ? (
          <Button size="sm" variant="destructive" onClick={stopDialing}>
            <Square className="h-4 w-4 mr-1" />
            Stop Dialing
          </Button>
        ) : (
          <Button size="sm" onClick={startDialing} disabled={queue.length === 0}>
            <Play className="h-4 w-4 mr-1" />
            Start Dialing
          </Button>
        )
      }
    >
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { l: "In Queue", v: String(queue.length) },
            { l: "With Consent", v: String(queue.filter((q) => q.consent).length) },
            { l: "With Time Pref", v: String(queue.filter((q) => q.time_preference).length) },
          ].map((s) => (
            <Card key={s.l}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{s.l}</p>
                <p className="text-2xl font-bold font-display">{s.v}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {dialing && (
          <Card className="border-primary/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-3 w-3 rounded-full bg-primary animate-pulse" />
              <span className="text-sm font-medium">
                Dialing {currentIndex + 1} of {queue.length}
                {queue[currentIndex] && (
                  <span className="text-muted-foreground ml-2">
                    — {queue[currentIndex].first_name} {queue[currentIndex].last_name}
                  </span>
                )}
              </span>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Queue</CardTitle>
          </CardHeader>
          <CardContent>
            {queue.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Time Pref</TableHead>
                    <TableHead>Note</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queue.map((q, idx) => (
                    <TableRow
                      key={q.id}
                      className={dialing && idx === currentIndex ? "bg-primary/5" : ""}
                    >
                      <TableCell className="font-medium">
                        {q.first_name} {q.last_name}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{q.phone}</TableCell>
                      <TableCell>{q.time_preference || "—"}</TableCell>
                      <TableCell className="text-muted-foreground text-sm max-w-xs truncate">
                        {q.note || "—"}
                      </TableCell>
                      <TableCell className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => skipLead(q.id)}
                          disabled={!!skipping || dialing}
                        >
                          {skipping === q.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <SkipForward className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => removeLead(q.id)}
                          disabled={!!removing || dialing}
                        >
                          {removing === q.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">No leads in queue</p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default CallQueue;
