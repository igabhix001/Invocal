import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PhoneMissed, Phone, Clock, Inbox } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSubAccount } from "@/hooks/useSubAccount";
import { invokeRetellFunction } from "@/lib/retellClient";
import { format } from "date-fns";
import { toast } from "sonner";

const MissedCalls = () => {
  const { agency, activeSubAccountId } = useSubAccount();
  const { data: missedCalls, isLoading } = useQuery({
    queryKey: ["missed-calls", activeSubAccountId],
    queryFn: async () => {
      let q = supabase
        .from("calls")
        .select("*, leads(id, first_name, last_name, phone)")
        .eq("direction", "inbound")
        .or("duration_seconds.lt.5,duration_seconds.is.null,call_status.eq.missed,call_status.eq.no-answer,end_reason.ilike.%no_answer%,end_reason.ilike.%missed%")
        .order("created_at", { ascending: false })
        .limit(200);
      if (activeSubAccountId) q = q.eq("sub_account_id", activeSubAccountId);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
  });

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
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">Missed Calls</h1>
          {missedCalls && missedCalls.length > 0 && (
            <Badge variant="secondary" className="text-xs">{missedCalls.length} missed</Badge>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => <Skeleton key={i} className="h-20 w-full" />)}
          </div>
        ) : !missedCalls || missedCalls.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Inbox className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-muted-foreground">No missed calls</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {missedCalls.map(call => {
              const lead = call.leads as any;
              const name = lead ? `${lead.first_name} ${lead.last_name || ""}`.trim() : "Unknown";
              const phone = lead?.phone || call.from_number || "—";

              return (
                <Card key={call.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
                        <PhoneMissed className="h-4 w-4 text-destructive" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{name}</p>
                        <p className="text-xs text-muted-foreground font-mono">{phone}</p>
                      </div>
                      <div className="text-right shrink-0 mr-2">
                        <p className="text-xs text-muted-foreground">{format(new Date(call.created_at), "MMM d, h:mm a")}</p>
                        {call.end_reason && (
                          <p className="text-[10px] text-muted-foreground">{call.end_reason}</p>
                        )}
                      </div>
                      <Button size="sm" className="gap-1.5 shrink-0" onClick={() => handleCallback(phone)}>
                        <Phone className="h-3.5 w-3.5" /> Call Back
                      </Button>
                    </div>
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

export default MissedCalls;
