import { useState, useEffect, useCallback, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PhoneIncoming, PhoneOff, Bot, User, Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { RetellWebClient } from "retell-client-js-sdk";

interface InboundCall {
  id: string;
  retell_call_id: string;
  phone_number: string | null;
  agent_id: string | null;
  lead_id: string | null;
  status: string;
  direction: string;
  started_at: string;
  leads?: { first_name: string; last_name: string | null; phone: string } | null;
}

const InboundCallAlert = () => {
  const [inboundCalls, setInboundCalls] = useState<InboundCall[]>([]);
  const [answering, setAnswering] = useState<string | null>(null);
  const [activeWebCall, setActiveWebCall] = useState<string | null>(null);
  const clientRef = useRef<RetellWebClient | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  // Poll for inbound ringing calls
  useEffect(() => {
    const fetchInbound = async () => {
      const { data } = await supabase
        .from("active_calls")
        .select("*, leads:lead_id(first_name, last_name, phone)")
        .eq("direction", "inbound")
        .eq("status", "ringing")
        .order("started_at", { ascending: false });

      if (data) {
        const filtered = data.filter((c: any) => !dismissed.has(c.retell_call_id));
        setInboundCalls(filtered as InboundCall[]);
      }
    };

    fetchInbound();
    const interval = setInterval(fetchInbound, 3000);

    // Realtime subscription for instant updates
    const channel = supabase
      .channel("inbound-ring-alert")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "active_calls",
        filter: "direction=eq.inbound",
      }, () => {
        fetchInbound();
      })
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [dismissed]);

  // Play ring sound when inbound calls exist
  useEffect(() => {
    if (inboundCalls.length > 0 && !activeWebCall) {
      if (!audioRef.current) {
        // Create a simple ring tone using oscillator approach via base64 wav
        audioRef.current = new Audio("data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdG+Jk5WHbGB3cYqWl4Fxam6Bj5SMeW5zgIuTjXx0eIGKkIh9dniAiY+LfXZ4gImPi312eICJj4t9dniAiY+LfXZ4gImPi312eA==");
        audioRef.current.loop = true;
        audioRef.current.volume = 0.5;
      }
      audioRef.current.play().catch(() => {});
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [inboundCalls.length, activeWebCall]);

  // Answer call via web (browser softphone)
  const handleAnswerCall = useCallback(async (call: InboundCall) => {
    setAnswering(call.retell_call_id);
    try {
      // Create a web call session to join the existing call
      const { data, error } = await supabase.functions.invoke("retell-web-call", {
        body: {
          agent_id: call.agent_id,
          metadata: {
            source: "inbound-answer",
            inbound_call_id: call.retell_call_id,
            lead_id: call.lead_id,
          },
        },
      });

      if (error || !data?.access_token) {
        throw new Error(data?.error || error?.message || "Failed to create web call");
      }

      const client = new RetellWebClient();
      clientRef.current = client;

      client.on("call_started", () => {
        setActiveWebCall(call.retell_call_id);
        toast.success("Connected to inbound call");
      });

      client.on("call_ended", () => {
        setActiveWebCall(null);
        clientRef.current = null;
        toast.info("Call ended");
        setDismissed(prev => new Set(prev).add(call.retell_call_id));
      });

      client.on("error", (err) => {
        console.error("Retell web call error:", err);
        toast.error("Call connection error");
        setActiveWebCall(null);
        clientRef.current = null;
      });

      await client.startCall({ accessToken: data.access_token });

      // Update the active call status
      await supabase
        .from("active_calls")
        .update({ status: "in-progress" })
        .eq("retell_call_id", call.retell_call_id);

    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setAnswering(null);
    }
  }, []);

  // Send to AI agent (let the AI handle it — just dismiss the alert)
  const handleSendToAgent = useCallback(async (call: InboundCall) => {
    // Update status to in-progress so the AI agent handles it
    await supabase
      .from("active_calls")
      .update({ status: "in-progress" })
      .eq("retell_call_id", call.retell_call_id);

    setDismissed(prev => new Set(prev).add(call.retell_call_id));
    toast.info("Call sent to AI agent");
  }, []);

  // End active web call
  const handleHangUp = useCallback(() => {
    clientRef.current?.stopCall();
    setActiveWebCall(null);
    clientRef.current = null;
  }, []);

  // Dismiss a ringing alert
  const handleDismiss = useCallback((callId: string) => {
    setDismissed(prev => new Set(prev).add(callId));
  }, []);

  if (inboundCalls.length === 0 && !activeWebCall) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-3 max-w-sm">
      {/* Active web call indicator */}
      {activeWebCall && (
        <Card className="border-green-500/50 bg-green-500/5 shadow-lg shadow-green-500/10 animate-in slide-in-from-bottom-2">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
                </span>
                <span className="text-sm font-medium">On Call</span>
                <Badge variant="outline" className="text-[10px]">Browser</Badge>
              </div>
              <Button
                variant="destructive"
                size="sm"
                className="gap-1 h-7"
                onClick={handleHangUp}
              >
                <PhoneOff className="h-3 w-3" /> Hang Up
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Ringing inbound calls */}
      {inboundCalls.map((call) => {
        const lead = call.leads as any;
        const callerName = lead
          ? `${lead.first_name} ${lead.last_name || ""}`.trim()
          : call.phone_number || "Unknown Caller";

        return (
          <Card
            key={call.id}
            className="border-primary/50 bg-primary/5 shadow-lg shadow-primary/10 animate-in slide-in-from-bottom-2"
          >
            <CardContent className="p-4 space-y-3">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PhoneIncoming className="h-5 w-5 text-primary animate-pulse" />
                  <div>
                    <p className="text-sm font-semibold">Incoming Call</p>
                    <p className="text-xs text-muted-foreground">{callerName}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => handleDismiss(call.retell_call_id)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>

              {/* Phone number */}
              {call.phone_number && (
                <p className="text-xs font-mono text-muted-foreground">
                  {call.phone_number}
                </p>
              )}

              {/* Action buttons */}
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  className="flex-1 gap-1.5"
                  onClick={() => handleAnswerCall(call)}
                  disabled={answering === call.retell_call_id || !!activeWebCall}
                >
                  {answering === call.retell_call_id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <User className="h-3.5 w-3.5" />
                  )}
                  Answer
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1 gap-1.5"
                  onClick={() => handleSendToAgent(call)}
                  disabled={!!activeWebCall}
                >
                  <Bot className="h-3.5 w-3.5" />
                  AI Agent
                </Button>
                <Button
                  variant="destructive"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={() => handleDismiss(call.retell_call_id)}
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default InboundCallAlert;
