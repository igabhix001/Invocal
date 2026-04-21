import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Send, Loader2, MessageSquare } from "lucide-react";

interface SmsTabProps {
  leadId: string;
  leadPhone?: string;
}

interface SmsMessage {
  id: string;
  body: string;
  direction: string;
  created_at: string;
  status: string | null;
}

const SmsTab = ({ leadId, leadPhone }: SmsTabProps) => {
  const [messages, setMessages] = useState<SmsMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const fetchMessages = async () => {
    const { data } = await supabase
      .from("sms_messages")
      .select("id, body, direction, created_at, status")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: true });
    setMessages(data || []);
    setLoading(false);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  useEffect(() => {
    fetchMessages();

    // Realtime subscription for new messages
    const channel = supabase
      .channel(`sms-lead-${leadId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "sms_messages", filter: `lead_id=eq.${leadId}` },
        (payload) => {
          const newMsg = payload.new as SmsMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadId]);

  const handleSend = async () => {
    if (!body.trim()) return;
    setSending(true);

    if (leadPhone) {
      // Send via Twilio edge function
      const { data, error } = await supabase.functions.invoke("send-sms", {
        body: { to: leadPhone, body: body.trim(), lead_id: leadId },
      });

      if (error || data?.error) {
        toast.error(data?.error || "Failed to send SMS");
      } else {
        toast.success("SMS sent via Twilio");
        setBody("");
        // Realtime will pick up the new message, but fetch as fallback
        setTimeout(fetchMessages, 500);
      }
    } else {
      // Fallback: save locally without sending
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { toast.error("Not authenticated"); setSending(false); return; }

      const { error } = await supabase.from("sms_messages").insert({
        lead_id: leadId,
        user_id: user.id,
        direction: "outbound",
        body: body.trim(),
      });

      if (error) {
        toast.error("Failed to send");
      } else {
        setBody("");
        await fetchMessages();
      }
    }
    setSending(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (loading) return <div className="flex justify-center py-12"><div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
        {messages.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p>No messages yet. Send the first text!</p>
          </div>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.direction === "outbound" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
              msg.direction === "outbound"
                ? "bg-primary text-primary-foreground rounded-br-md"
                : "bg-muted text-foreground rounded-bl-md"
            }`}>
              <p>{msg.body}</p>
              <p className={`text-[10px] mt-1 ${msg.direction === "outbound" ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                {msg.status && <span className="ml-1">· {msg.status}</span>}
              </p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Compose */}
      <div className="border-t border-border p-3 flex gap-2">
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={leadPhone ? `Text ${leadPhone}...` : "Type a message..."}
          rows={1}
          className="min-h-[40px] resize-none"
        />
        <Button size="icon" onClick={handleSend} disabled={sending || !body.trim()}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
};

export default SmsTab;
