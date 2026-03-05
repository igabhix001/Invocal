import { useState, useEffect, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Send, Plus, Loader2, MessageSquare } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { toast } from "sonner";

interface Conversation {
  leadId: string;
  name: string;
  phone: string;
  lastMsg: string;
  time: string;
  unread: number;
}

const SmsTexting = () => {
  const qc = useQueryClient();
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: messages } = useQuery({
    queryKey: ["sms-messages"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sms_messages")
        .select("*, leads(first_name, last_name, phone)")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel("sms-inbox")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "sms_messages" }, () => {
        qc.invalidateQueries({ queryKey: ["sms-messages"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc]);

  const allMsgs = messages || [];
  const sent = allMsgs.filter((m) => m.direction === "outbound").length;
  const received = allMsgs.filter((m) => m.direction === "inbound").length;

  // Group by lead
  const byLead: Record<string, any[]> = {};
  allMsgs.forEach((m: any) => {
    const key = m.lead_id || "unknown";
    if (!byLead[key]) byLead[key] = [];
    byLead[key].push(m);
  });

  const conversations: Conversation[] = Object.entries(byLead).map(([leadId, msgs]) => {
    const lead = (msgs[0] as any).leads;
    return {
      leadId,
      name: lead ? `${lead.first_name} ${lead.last_name}` : "Unknown",
      phone: lead?.phone || "",
      lastMsg: msgs[0].body,
      time: msgs[0].created_at,
      unread: msgs.filter((m: any) => m.direction === "inbound" && m.status !== "read").length,
    };
  });

  // Auto-select first conversation
  useEffect(() => {
    if (!selectedLeadId && conversations.length > 0) {
      setSelectedLeadId(conversations[0].leadId);
    }
  }, [conversations.length]);

  const selectedConvo = conversations.find((c) => c.leadId === selectedLeadId);
  const selectedMsgs = selectedLeadId ? (byLead[selectedLeadId] || []).slice().reverse() : [];

  useEffect(() => {
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  }, [selectedMsgs.length]);

  const handleSend = async () => {
    if (!body.trim() || !selectedConvo) return;
    setSending(true);

    const { data, error } = await supabase.functions.invoke("send-sms", {
      body: { to: selectedConvo.phone, body: body.trim(), lead_id: selectedConvo.leadId },
    });

    if (error || data?.error) {
      toast.error(data?.error || "Failed to send SMS");
    } else {
      toast.success("SMS sent");
      setBody("");
      qc.invalidateQueries({ queryKey: ["sms-messages"] });
    }
    setSending(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <DashboardLayout
      title="SMS / Texting"
      subtitle="Send and manage text messages"
      actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Message</Button>}
    >
      <div className="flex-1 overflow-hidden p-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
          {[
            { l: "Total Messages", v: String(allMsgs.length) },
            { l: "Sent", v: String(sent) },
            { l: "Received", v: String(received) },
            { l: "Conversations", v: String(conversations.length) },
          ].map((s) => (
            <Card key={s.l}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{s.l}</p>
                <p className="text-2xl font-bold font-display">{s.v}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[calc(100%-6rem)]">
          {/* Conversations list */}
          <Card className="lg:col-span-1 flex flex-col">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Conversations</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-auto space-y-1 p-2">
              {conversations.length > 0 ? (
                conversations.map((c) => (
                  <div
                    key={c.leadId}
                    onClick={() => setSelectedLeadId(c.leadId)}
                    className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition-colors ${
                      selectedLeadId === c.leadId ? "bg-primary/10" : "hover:bg-muted/50"
                    }`}
                  >
                    <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">
                      {c.name.split(" ").map((n: string) => n[0]).join("")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium">{c.name}</p>
                        <span className="text-[10px] text-muted-foreground">
                          {format(new Date(c.time), "h:mm a")}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{c.lastMsg}</p>
                    </div>
                    {c.unread > 0 && (
                      <Badge className="h-5 w-5 p-0 flex items-center justify-center text-[10px]">
                        {c.unread}
                      </Badge>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">No conversations</p>
              )}
            </CardContent>
          </Card>

          {/* Message thread */}
          <Card className="lg:col-span-2 flex flex-col">
            <CardHeader className="pb-2 border-b">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">
                  {selectedConvo?.name || "Select a conversation"}
                </CardTitle>
                {selectedConvo?.phone && (
                  <span className="text-xs text-muted-foreground">{selectedConvo.phone}</span>
                )}
              </div>
            </CardHeader>
            <CardContent className="flex-1 p-4 space-y-3 overflow-auto">
              {selectedMsgs.length > 0 ? (
                selectedMsgs.map((m: any) => (
                  <div key={m.id} className={`flex ${m.direction === "outbound" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`rounded-2xl px-4 py-2.5 text-sm max-w-[75%] ${
                        m.direction === "outbound"
                          ? "bg-primary text-primary-foreground rounded-br-md"
                          : "bg-muted rounded-bl-md"
                      }`}
                    >
                      <p>{m.body}</p>
                      <p className={`text-[10px] mt-1 ${m.direction === "outbound" ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                        {format(new Date(m.created_at), "h:mm a")}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                  <MessageSquare className="h-8 w-8 mb-2 opacity-40" />
                  <p className="text-sm">No messages to display</p>
                </div>
              )}
              <div ref={bottomRef} />
            </CardContent>
            <div className="p-3 border-t flex gap-2">
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={selectedConvo ? "Type a message..." : "Select a conversation first"}
                disabled={!selectedConvo}
                rows={1}
                className="min-h-[40px] resize-none"
              />
              <Button
                size="icon"
                onClick={handleSend}
                disabled={sending || !body.trim() || !selectedConvo}
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default SmsTexting;
