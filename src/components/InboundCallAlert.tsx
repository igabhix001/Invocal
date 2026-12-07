import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  PhoneIncoming, PhoneOff, Bot, User, Loader2, X, Phone, Wifi, WifiOff,
  ChevronUp, ChevronDown, Mic, MicOff, PhoneForwarded, Hash, Clock,
  Delete, StickyNote, History,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSubAccount } from "@/hooks/useSubAccount";
import { invokeRetellFunction } from "@/lib/retellClient";
import { toast } from "sonner";
import { RetellWebClient } from "retell-client-js-sdk";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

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

type SoftphoneView = "dialpad" | "transfer" | "dtmf" | "notes" | "recents";

const DIAL_KEYS = ["1","2","3","4","5","6","7","8","9","*","0","#"];

const InboundCallAlert = () => {
  const { agency, activeSubAccountId } = useSubAccount();
  const [inboundCalls, setInboundCalls] = useState<InboundCall[]>([]);
  const [answering, setAnswering] = useState<string | null>(null);
  const [activeWebCall, setActiveWebCall] = useState<string | null>(null);
  const clientRef = useRef<RetellWebClient | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState(false);
  const [online, setOnline] = useState(true);

  // Softphone state
  const [dialInput, setDialInput] = useState("");
  const [view, setView] = useState<SoftphoneView>("dialpad");
  const [muted, setMuted] = useState(false);
  const [callNote, setCallNote] = useState("");
  const [callStartTime, setCallStartTime] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [dialing, setDialing] = useState(false);
  const [transferNumber, setTransferNumber] = useState("");

  const isRinging = inboundCalls.length > 0;

  // Call timer
  useEffect(() => {
    if (!callStartTime) { setElapsed(0); return; }
    const interval = setInterval(() => setElapsed(Math.floor((Date.now() - callStartTime) / 1000)), 1000);
    return () => clearInterval(interval);
  }, [callStartTime]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  // Recent calls
  const { data: recentCalls } = useQuery({
    queryKey: ["recent-calls-softphone"],
    queryFn: async () => {
      const { data } = await supabase
        .from("calls")
        .select("id, direction, from_number, to_number, duration_seconds, created_at, leads(first_name, last_name, phone)")
        .order("created_at", { ascending: false })
        .limit(10);
      return data || [];
    },
    refetchInterval: 30000,
  });

  // Warm transfer numbers
  const { data: warmNumbers } = useQuery({
    queryKey: ["warm-transfer-numbers"],
    queryFn: async () => {
      const { data } = await supabase.from("warm_transfer_numbers").select("*");
      return data || [];
    },
  });

  // Auto-expand when ringing
  useEffect(() => {
    if (isRinging) setExpanded(true);
  }, [isRinging]);

  // Poll for inbound ringing calls
  useEffect(() => {
    if (!online) return;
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
    const channel = supabase
      .channel("inbound-ring-alert")
      .on("postgres_changes", { event: "*", schema: "public", table: "active_calls", filter: "direction=eq.inbound" }, () => fetchInbound())
      .subscribe();
    return () => { clearInterval(interval); supabase.removeChannel(channel); };
  }, [dismissed, online]);

  // Ring sound
  useEffect(() => {
    if (isRinging && !activeWebCall) {
      if (!audioRef.current) {
        audioRef.current = new Audio("data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdG+Jk5WHbGB3cYqWl4Fxam6Bj5SMeW5zgIuTjXx0eIGKkIh9dniAiY+LfXZ4gImPi312eICJj4t9dniAiY+LfXZ4gImPi312eA==");
        audioRef.current.loop = true;
        audioRef.current.volume = 0.5;
      }
      audioRef.current.play().catch(() => {});
    } else {
      if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; }
    }
    return () => { if (audioRef.current) audioRef.current.pause(); };
  }, [isRinging, activeWebCall]);

  const handleAnswerCall = useCallback(async (call: InboundCall) => {
    setAnswering(call.retell_call_id);
    // NOTE: This opens a new AI web call for monitoring/interaction.
    // Retell's v2 API does not support browser-side PSTN bridging.
    // The inbound PSTN call is already being handled by the AI agent.
    // This web call allows the agent to listen in or interact with the AI session.
    toast.info('Opening AI monitoring session for this inbound call...');
    try {
      const data = await invokeRetellFunction<{ access_token?: string }>(
        'retell-web-call',
        { agent_id: call.agent_id, metadata: { source: 'inbound-monitor', inbound_call_id: call.retell_call_id, lead_id: call.lead_id } },
        { agencyId: agency?.id, subAccountId: activeSubAccountId },
      );
      if (!data?.access_token) throw new Error('Failed to create monitoring session');
      const client = new RetellWebClient();
      clientRef.current = client;
      client.on('call_started', () => { setActiveWebCall(call.retell_call_id); setCallStartTime(Date.now()); toast.success('Monitoring session active — AI is handling the PSTN call'); });
      client.on('call_ended', () => { setActiveWebCall(null); setCallStartTime(null); clientRef.current = null; toast.info('Monitoring session ended'); setDismissed(prev => new Set(prev).add(call.retell_call_id)); });
      client.on('error', (err) => { console.error('Retell web call error:', err); toast.error('Monitoring session error'); setActiveWebCall(null); setCallStartTime(null); clientRef.current = null; });
      await client.startCall({ accessToken: data.access_token });
      await supabase.from('active_calls').update({ status: 'in-progress' }).eq('retell_call_id', call.retell_call_id);
    } catch (e: any) { toast.error(e.message); } finally { setAnswering(null); }
  }, [agency?.id, activeSubAccountId]);


  const handleSendToAgent = useCallback(async (call: InboundCall) => {
    await supabase.from("active_calls").update({ status: "in-progress" }).eq("retell_call_id", call.retell_call_id);
    setDismissed(prev => new Set(prev).add(call.retell_call_id));
    toast.info("Call sent to AI agent");
  }, []);

  const handleHangUp = useCallback(() => {
    clientRef.current?.stopCall();
    setActiveWebCall(null);
    setCallStartTime(null);
    setMuted(false);
    setCallNote("");
    clientRef.current = null;
  }, []);

  const handleDismiss = useCallback((callId: string) => {
    setDismissed(prev => new Set(prev).add(callId));
  }, []);

  // Dial outbound
  const handleDial = useCallback(async (numberOverride?: string) => {
    const phoneNumber = numberOverride || dialInput.trim();
    if (!phoneNumber) return;
    setDialing(true);
    try {
      await invokeRetellFunction(
        "retell-call",
        { phone_number: phoneNumber },
        { agencyId: agency?.id, subAccountId: activeSubAccountId },
      );
      toast.success(`Calling ${phoneNumber}...`);
      setDialInput("");
    } catch (e: any) {
      toast.error(e.message || "Failed to place call");
    } finally {
      setDialing(false);
    }
  }, [dialInput, agency?.id, activeSubAccountId]);

  // Mute toggle
  const handleMuteToggle = useCallback(async () => {
    if (!activeWebCall) return;
    try {
      await invokeRetellFunction(
        "retell-mute-call",
        { call_id: activeWebCall, mute: !muted },
        { agencyId: agency?.id, subAccountId: activeSubAccountId },
      );
      setMuted(!muted);
    } catch (e: unknown) { toast.error(e instanceof Error ? e.message : "Failed to toggle mute"); }
  }, [activeWebCall, muted, agency?.id, activeSubAccountId]);

  // Transfer
  const handleTransfer = useCallback(async (number: string) => {
    if (!activeWebCall || !number.trim()) return;
    try {
      await invokeRetellFunction(
        "retell-transfer",
        { call_id: activeWebCall, transfer_number: number.trim() },
        { agencyId: agency?.id, subAccountId: activeSubAccountId },
      );
      toast.success(`Transferring to ${number}...`);
      setView("dialpad");
      setTransferNumber("");
    } catch (e: unknown) { toast.error(e instanceof Error ? e.message : "Transfer failed"); }
  }, [activeWebCall, agency?.id, activeSubAccountId]);

  const handleDialKey = (key: string) => {
    if (view === "dtmf") {
      setDialInput(prev => prev + key);
    } else {
      setDialInput(prev => prev + key);
    }
  };

  // Keyboard support for physical keyboard
  useEffect(() => {
    if (!expanded || (view !== "dialpad" && view !== "dtmf")) return;
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "TEXTAREA") return;

      // Allow Enter to place call from anywhere in the softphone
      if (e.key === "Enter" && view === "dialpad" && !activeWebCall && dialInput.trim()) {
        e.preventDefault();
        handleDial();
        return;
      }

      // Don't intercept other keys when typing in input
      if (tag === "INPUT") return;

      if (DIAL_KEYS.includes(e.key)) {
        e.preventDefault();
        handleDialKey(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        setDialInput(prev => prev.slice(0, -1));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [expanded, view, activeWebCall, dialInput, handleDial]);

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2" style={{ maxWidth: "340px" }}>
      {expanded && (
        <Card className="w-full shadow-xl border-border/50 bg-card overflow-hidden">
          <CardContent className="p-0">
            {/* Active web call banner */}
            {activeWebCall && (
              <div className="bg-green-500/10 border-b border-green-500/20 p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
                    </span>
                    <span className="text-sm font-semibold">On Call</span>
                    <Badge variant="outline" className="text-[10px]">{formatTime(elapsed)}</Badge>
                  </div>
                  <Button variant="destructive" size="sm" className="gap-1 h-7" onClick={handleHangUp}>
                    <PhoneOff className="h-3 w-3" /> End
                  </Button>
                </div>
                {/* In-call controls */}
                <div className="flex items-center gap-1.5">
                  <Button variant={muted ? "destructive" : "secondary"} size="sm" className="h-7 gap-1 flex-1" onClick={handleMuteToggle}>
                    {muted ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                    {muted ? "Unmute" : "Mute"}
                  </Button>
                  <Button variant={view === "transfer" ? "default" : "secondary"} size="sm" className="h-7 gap-1 flex-1" onClick={() => setView(view === "transfer" ? "dialpad" : "transfer")}>
                    <PhoneForwarded className="h-3 w-3" /> Transfer
                  </Button>
                  <Button variant={view === "dtmf" ? "default" : "secondary"} size="sm" className="h-7 gap-1 flex-1" onClick={() => setView(view === "dtmf" ? "dialpad" : "dtmf")}>
                    <Hash className="h-3 w-3" /> DTMF
                  </Button>
                  <Button variant={view === "notes" ? "default" : "secondary"} size="sm" className="h-7 gap-1" onClick={() => setView(view === "notes" ? "dialpad" : "notes")}>
                    <StickyNote className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            )}

            {/* Ringing calls */}
            {inboundCalls.map((call) => {
              const lead = call.leads as any;
              const callerName = lead ? `${lead.first_name} ${lead.last_name || ""}`.trim() : call.phone_number || "Unknown Caller";
              return (
                <div key={call.id} className="border-b border-primary/20 bg-primary/5 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <PhoneIncoming className="h-4 w-4 text-primary animate-pulse" />
                      <div>
                        <p className="text-sm font-semibold leading-tight">Incoming Call</p>
                        <p className="text-xs text-muted-foreground">{callerName}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleDismiss(call.retell_call_id)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {call.phone_number && <p className="text-xs font-mono text-muted-foreground">{call.phone_number}</p>}
                  <div className="flex items-center gap-2">
                    <Button size="sm" className="flex-1 gap-1.5 h-8" onClick={() => handleAnswerCall(call)} disabled={answering === call.retell_call_id || !!activeWebCall}>
                      {answering === call.retell_call_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <User className="h-3.5 w-3.5" />}
                      Answer
                    </Button>
                    <Button variant="secondary" size="sm" className="flex-1 gap-1.5 h-8" onClick={() => handleSendToAgent(call)} disabled={!!activeWebCall}>
                      <Bot className="h-3.5 w-3.5" /> AI Agent
                    </Button>
                    <Button variant="destructive" size="icon" className="h-8 w-8 shrink-0" onClick={() => handleDismiss(call.retell_call_id)}>
                      <PhoneOff className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}

            {/* Transfer view */}
            {view === "transfer" && activeWebCall && (
              <div className="p-3 space-y-2 border-b">
                <p className="text-xs font-medium text-muted-foreground">Transfer Call To:</p>
                <div className="flex gap-2">
                  <Input placeholder="Phone number" value={transferNumber} onChange={e => setTransferNumber(e.target.value)} className="h-8 text-sm" />
                  <Button size="sm" className="h-8" onClick={() => handleTransfer(transferNumber)} disabled={!transferNumber.trim()}>
                    <PhoneForwarded className="h-3 w-3" />
                  </Button>
                </div>
                {warmNumbers && warmNumbers.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Quick Pick</p>
                    {warmNumbers.map(n => (
                      <button key={n.id} className="w-full text-left text-xs p-1.5 rounded hover:bg-muted flex justify-between" onClick={() => handleTransfer(n.phone_number)}>
                        <span>{n.label}</span>
                        <span className="font-mono text-muted-foreground">{n.phone_number}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Notes view */}
            {view === "notes" && activeWebCall && (
              <div className="p-3 border-b">
                <Textarea placeholder="Add call notes..." value={callNote} onChange={e => setCallNote(e.target.value)} className="text-sm min-h-[80px] resize-none" />
              </div>
            )}

            {/* Dial pad / DTMF */}
            {(view === "dialpad" || view === "dtmf") && (
              <div className="p-3 space-y-2">
                {/* Number input */}
                <div className="flex items-center gap-2">
                  <Input
                    value={dialInput}
                    onChange={e => setDialInput(e.target.value)}
                    placeholder={view === "dtmf" ? "DTMF tones" : "Enter number"}
                    className="h-9 text-center font-mono text-lg tracking-widest"
                  />
                  {dialInput && (
                    <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => setDialInput(prev => prev.slice(0, -1))}>
                      <Delete className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                {/* Keys */}
                <div className="grid grid-cols-3 gap-1.5">
                  {DIAL_KEYS.map(key => (
                    <button
                      key={key}
                      onClick={() => handleDialKey(key)}
                      className="h-11 rounded-lg bg-muted hover:bg-muted/80 active:bg-primary/10 text-lg font-medium transition-colors"
                    >
                      {key}
                    </button>
                  ))}
                </div>
                {/* Call button */}
                {view === "dialpad" && !activeWebCall && (
                  <Button className="w-full gap-2" onClick={() => handleDial()} disabled={!dialInput.trim() || dialing}>
                    {dialing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Phone className="h-4 w-4" />}
                    Call
                  </Button>
                )}
              </div>
            )}

            {/* Recents view */}
            {view === "recents" && (
              <ScrollArea className="h-[280px]">
                <div className="p-2 space-y-1">
                  {(recentCalls || []).map(call => {
                    const lead = call.leads as any;
                    const name = lead ? `${lead.first_name} ${lead.last_name || ""}`.trim() : "Unknown";
                    const number = (call.direction === "inbound" ? call.from_number : call.to_number) || lead?.phone || null;
                    return (
                      <button
                        key={call.id}
                        className="w-full text-left p-2 rounded-md hover:bg-muted flex items-center gap-2"
                        onClick={() => { if (number) { handleDial(number); } else { toast.error("No phone number available"); } setView("dialpad"); }}
                      >
                        {call.direction === "inbound" ? (
                          <PhoneIncoming className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                        ) : (
                          <Phone className="h-3.5 w-3.5 text-green-500 shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{name}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">{number || "—"}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-[10px] text-muted-foreground">{format(new Date(call.created_at), "MMM d")}</p>
                          <p className="text-[10px] text-muted-foreground">{call.duration_seconds ? `${Math.floor(call.duration_seconds / 60)}:${(call.duration_seconds % 60).toString().padStart(2, "0")}` : "0:00"}</p>
                        </div>
                      </button>
                    );
                  })}
                  {(!recentCalls || recentCalls.length === 0) && (
                    <p className="text-xs text-muted-foreground text-center py-4">No recent calls</p>
                  )}
                </div>
              </ScrollArea>
            )}

            {/* Bottom tab bar (when no active call ringing) */}
            {!isRinging && (
              <div className="flex border-t">
                {([
                  { key: "dialpad" as SoftphoneView, icon: Hash, label: "Keypad" },
                  { key: "recents" as SoftphoneView, icon: History, label: "Recents" },
                ]).map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setView(tab.key)}
                    className={`flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px] transition-colors ${view === tab.key ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    <tab.icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Persistent softphone button */}
      <button
        onClick={() => setExpanded(!expanded)}
        className={`
          relative flex items-center gap-2 rounded-full px-4 py-2.5 shadow-lg transition-all duration-200 hover:scale-105
          ${activeWebCall ? "bg-green-500 text-white shadow-green-500/30" : isRinging ? "bg-primary text-primary-foreground shadow-primary/30" : "bg-card text-foreground border border-border shadow-md"}
        `}
      >
        <div className="relative">
          <Phone className={`h-4 w-4 ${isRinging ? "animate-pulse" : ""}`} />
          {isRinging && (
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
            </span>
          )}
        </div>
        <span className="text-xs font-medium">
          {activeWebCall ? `On Call ${formatTime(elapsed)}` : isRinging ? `${inboundCalls.length} Ringing` : "Softphone"}
        </span>
        <button
          onClick={(e) => { e.stopPropagation(); setOnline(!online); toast.info(online ? "Softphone offline" : "Softphone online"); }}
          className={`ml-1 rounded-full p-1 transition-colors ${online ? "text-green-400 hover:text-green-300" : "text-muted-foreground hover:text-foreground"}`}
          title={online ? "Online — click to go offline" : "Offline — click to go online"}
        >
          {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
        </button>
        {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
      </button>
    </div>
  );
};

export default InboundCallAlert;
