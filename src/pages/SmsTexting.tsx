import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

const SmsTexting = () => {
  const { data: messages } = useQuery({
    queryKey: ["sms-messages"],
    queryFn: async () => {
      const { data, error } = await supabase.from("sms_messages").select("*, leads(first_name, last_name)").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });

  const allMsgs = messages || [];
  const sent = allMsgs.filter(m => m.direction === "outbound").length;
  const received = allMsgs.filter(m => m.direction === "inbound").length;

  // Group by lead
  const byLead: Record<string, any[]> = {};
  allMsgs.forEach((m: any) => {
    const key = m.lead_id || "unknown";
    if (!byLead[key]) byLead[key] = [];
    byLead[key].push(m);
  });
  const conversations = Object.entries(byLead).map(([leadId, msgs]) => ({
    leadId,
    name: (msgs[0] as any).leads ? `${(msgs[0] as any).leads.first_name} ${(msgs[0] as any).leads.last_name}` : "Unknown",
    lastMsg: msgs[0].body,
    time: msgs[0].created_at,
  }));

  const selectedConvo = conversations[0];
  const selectedMsgs = selectedConvo ? byLead[selectedConvo.leadId] : [];

  return (
    <DashboardLayout title="SMS / Texting" subtitle="Send and manage text messages" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Message</Button>}>
      <div className="flex-1 overflow-hidden p-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
          {[{ l: "Total Messages", v: String(allMsgs.length) }, { l: "Sent", v: String(sent) }, { l: "Received", v: String(received) }, { l: "Conversations", v: String(conversations.length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[calc(100%-6rem)]">
          <Card className="lg:col-span-1">
            <CardHeader className="pb-2"><CardTitle className="text-sm">Conversations</CardTitle></CardHeader>
            <CardContent className="space-y-1 p-2">
              {conversations.length > 0 ? conversations.map(c => (
                <div key={c.leadId} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 cursor-pointer">
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">{c.name.split(" ").map((n: string) => n[0]).join("")}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between"><p className="text-sm font-medium">{c.name}</p><span className="text-[10px] text-muted-foreground">{format(new Date(c.time), "h:mm a")}</span></div>
                    <p className="text-xs text-muted-foreground truncate">{c.lastMsg}</p>
                  </div>
                </div>
              )) : <p className="text-sm text-muted-foreground text-center py-4">No conversations</p>}
            </CardContent>
          </Card>
          <Card className="lg:col-span-2 flex flex-col">
            <CardHeader className="pb-2 border-b"><CardTitle className="text-sm">{selectedConvo?.name || "Select a conversation"}</CardTitle></CardHeader>
            <CardContent className="flex-1 p-4 space-y-4 overflow-auto">
              {selectedMsgs?.map((m: any) => (
                <div key={m.id} className={`flex ${m.direction === "outbound" ? "justify-end" : ""}`}>
                  <div className={`rounded-lg px-3 py-2 text-sm max-w-xs ${m.direction === "outbound" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{m.body}</div>
                </div>
              ))}
              {!selectedConvo && <p className="text-sm text-muted-foreground text-center py-8">No messages to display</p>}
            </CardContent>
            <div className="p-3 border-t flex gap-2">
              <Input placeholder="Type a message..." className="flex-1 h-9" />
              <Button size="sm"><Send className="h-4 w-4" /></Button>
            </div>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default SmsTexting;
