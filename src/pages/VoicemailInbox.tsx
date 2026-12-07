import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import AudioWaveformPlayer from "@/components/AudioWaveformPlayer";
import { Voicemail, Phone, Check, Clock, Inbox } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSubAccount } from "@/hooks/useSubAccount";
import { invokeRetellFunction } from "@/lib/retellClient";
import { format } from "date-fns";
import { toast } from "sonner";

const VoicemailInbox = () => {
  const queryClient = useQueryClient();
  const { agency, activeSubAccountId } = useSubAccount();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: voicemails, isLoading } = useQuery({
    queryKey: ["voicemail-inbox", activeSubAccountId],
    queryFn: async () => {
      let q = supabase
        .from("calls")
        .select("*, leads(id, first_name, last_name, phone)")
        .or("answered_by_machine.eq.true,end_reason.ilike.%voicemail%")
        .order("created_at", { ascending: false })
        .limit(200);
      if (activeSubAccountId) q = q.eq("sub_account_id", activeSubAccountId);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
  });

  const unreadCount = (voicemails || []).filter(v => !v.is_read).length;

  const markRead = async (id: string) => {
    await supabase.from("calls").update({ is_read: true }).eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["voicemail-inbox"] });
  };

  const markAllRead = async () => {
    const unread = (voicemails || []).filter(v => !v.is_read);
    if (unread.length === 0) return;
    for (const v of unread) {
      await supabase.from("calls").update({ is_read: true }).eq("id", v.id);
    }
    queryClient.invalidateQueries({ queryKey: ["voicemail-inbox"] });
    toast.success("All marked as read");
  };

  const handleCallback = async (phone: string) => {
    try {
      await invokeRetellFunction("retell-call", { phone_number: phone }, { agencyId: agency?.id, subAccountId: activeSubAccountId });
      toast.success(`Calling ${phone}...`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to place callback");
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">Voicemail Inbox</h1>
            {unreadCount > 0 && (
              <Badge variant="destructive" className="text-xs">{unreadCount} unread</Badge>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={markAllRead} disabled={unreadCount === 0}>
            <Check className="h-3.5 w-3.5 mr-1.5" /> Mark All Read
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
        ) : !voicemails || voicemails.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Inbox className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-muted-foreground">No voicemails yet</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {voicemails.map(vm => {
              const lead = vm.leads as any;
              const name = lead ? `${lead.first_name} ${lead.last_name || ""}`.trim() : "Unknown";
              const phone = lead?.phone || vm.from_number || vm.to_number || "—";
              const isExpanded = expandedId === vm.id;

              return (
                <Card
                  key={vm.id}
                  className={`cursor-pointer transition-colors ${!vm.is_read ? "border-primary/30 bg-primary/5" : ""}`}
                  onClick={() => { setExpandedId(isExpanded ? null : vm.id); if (!vm.is_read) markRead(vm.id); }}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${!vm.is_read ? "bg-primary/10" : "bg-muted"}`}>
                        <Voicemail className={`h-4 w-4 ${!vm.is_read ? "text-primary" : "text-muted-foreground"}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className={`text-sm truncate ${!vm.is_read ? "font-semibold" : "font-medium"}`}>{name}</p>
                          {!vm.is_read && <span className="h-2 w-2 rounded-full bg-primary shrink-0" />}
                        </div>
                        <p className="text-xs text-muted-foreground font-mono">{phone}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs text-muted-foreground">{format(new Date(vm.created_at), "MMM d, h:mm a")}</p>
                        <div className="flex items-center gap-1 justify-end mt-0.5">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <p className="text-xs text-muted-foreground">
                            {vm.duration_seconds ? `${Math.floor(vm.duration_seconds / 60)}:${(vm.duration_seconds % 60).toString().padStart(2, "0")}` : "0:00"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t space-y-3">
                        {vm.recording_url && vm.recording_url.trim() && (
                          <AudioWaveformPlayer src={vm.recording_url} />
                        )}
                        {vm.transcript && vm.transcript.trim() && (
                          <div className="bg-muted/50 rounded-md p-3">
                            <p className="text-xs font-medium text-muted-foreground mb-1">Transcript</p>
                            <p className="text-sm whitespace-pre-wrap">{vm.transcript}</p>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <Button size="sm" className="gap-1.5" onClick={(e) => { e.stopPropagation(); handleCallback(phone); }}>
                            <Phone className="h-3.5 w-3.5" /> Callback
                          </Button>
                          {vm.recording_url && vm.recording_url.trim() && (
                            <Button variant="outline" size="sm" asChild>
                              <a href={vm.recording_url} download target="_blank" rel="noopener noreferrer">Download</a>
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default VoicemailInbox;
