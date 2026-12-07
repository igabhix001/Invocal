import { useState, useEffect, useRef, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Phone, PhoneOff, Activity, Clock, Users, PhoneForwarded, Loader2,
  PhoneIncoming, PhoneOutgoing, Mic, MicOff, StickyNote, Wifi, WifiOff,
  BarChart3, XCircle, Volume2, Bell, BellOff, MessageSquare,
  Headphones, Radio, PhoneCall, Voicemail
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow, format, startOfDay } from "date-fns";
import { toast } from "sonner";
import CallDispositionDialog from "@/components/CallDispositionDialog";
import { useAdmin } from "@/hooks/useAdmin";

/* ─── Sentiment Analysis ─── */
const POSITIVE_WORDS = ["great", "love", "perfect", "excellent", "amazing", "wonderful", "fantastic", "happy", "yes", "absolutely", "thank", "sure", "good", "interested", "agree"];
const NEGATIVE_WORDS = ["no", "bad", "terrible", "awful", "hate", "cancel", "complaint", "angry", "frustrated", "problem", "issue", "wrong", "never", "worst", "refund", "disappointed"];

type SentimentLevel = "positive" | "neutral" | "negative";

const analyzeSentiment = (transcript: Array<{ role: string; content: string }>): SentimentLevel => {
  const text = transcript.map(t => t.content).join(" ").toLowerCase();
  let posCount = 0;
  let negCount = 0;
  POSITIVE_WORDS.forEach(w => { if (text.includes(w)) posCount++; });
  NEGATIVE_WORDS.forEach(w => { if (text.includes(w)) negCount++; });
  if (negCount > posCount + 1) return "negative";
  if (posCount > negCount + 1) return "positive";
  return "neutral";
};

const sentimentConfig: Record<SentimentLevel, { color: string; label: string }> = {
  positive: { color: "bg-green-500", label: "Positive" },
  neutral: { color: "bg-yellow-500", label: "Neutral" },
  negative: { color: "bg-red-500", label: "Negative" },
};

/* ─── Live Timer ─── */
const LiveTimer = ({ startedAt }: { startedAt: string }) => {
  const [elapsed, setElapsed] = useState("");
  useEffect(() => {
    const update = () => {
      const diff = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
      const mins = Math.floor(diff / 60);
      const secs = diff % 60;
      setElapsed(`${mins}:${secs.toString().padStart(2, "0")}`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);
  return <span className="font-mono text-sm">{elapsed}</span>;
};

/* ─── Status colours ─── */
const statusColor: Record<string, string> = {
  "in-progress": "bg-green-500/10 text-green-600 border-green-500/20",
  ringing: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  initiated: "bg-blue-500/10 text-blue-600 border-blue-500/20",
};

/* ─── Connection status pulse ─── */
const ConnectionIndicator = ({ connected }: { connected: boolean }) => (
  <div className="flex items-center gap-1.5 text-xs">
    {connected ? (
      <>
        <Wifi className="h-3.5 w-3.5 text-green-500" />
        <span className="text-green-600 font-medium">Live</span>
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
        </span>
      </>
    ) : (
      <>
        <WifiOff className="h-3.5 w-3.5 text-destructive" />
        <span className="text-destructive font-medium">Disconnected</span>
      </>
    )}
  </div>
);

/* ─── Sentiment Dot ─── */
const SentimentDot = ({ sentiment }: { sentiment: SentimentLevel }) => {
  const cfg = sentimentConfig[sentiment];
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={`inline-block h-2.5 w-2.5 rounded-full ${cfg.color} shrink-0`} />
        </TooltipTrigger>
        <TooltipContent side="top">
          <p className="text-xs">{cfg.label} sentiment</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

/* ─── Main Component ─── */
const ActiveCalls = () => {
  const queryClient = useQueryClient();
  const { isAdmin } = useAdmin();

  /* Transfer state */
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [transferCallId, setTransferCallId] = useState<string | null>(null);
  const [transferLeadId, setTransferLeadId] = useState<string | null>(null);
  const [transferNumber, setTransferNumber] = useState("");
  const [transferLabel, setTransferLabel] = useState("");
  const [transferring, setTransferring] = useState(false);

  /* End-call state */
  const [endingCallId, setEndingCallId] = useState<string | null>(null);

  /* Disposition state */
  const [dispositionOpen, setDispositionOpen] = useState(false);
  const [dispositionCallId, setDispositionCallId] = useState<string | null>(null);
  const [dispositionLeadId, setDispositionLeadId] = useState<string | null>(null);

  /* Notes state */
  const [notesDialogOpen, setNotesDialogOpen] = useState(false);
  const [notesCallId, setNotesCallId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [loadingNote, setLoadingNote] = useState(false);

  /* Transcript state */
  const [transcriptDialogOpen, setTranscriptDialogOpen] = useState(false);
  const [transcriptCallId, setTranscriptCallId] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState<Array<{ role: string; content: string }>>([]);
  const wsRef = useRef<WebSocket | null>(null);

  /* Desktop notifications */
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const prevCallCountRef = useRef(0);

  /* Realtime connection status */
  const [realtimeConnected, setRealtimeConnected] = useState(true);

  /* Mute state per call */
  const [mutedCalls, setMutedCalls] = useState<Record<string, boolean>>({});
  const [mutingCallId, setMutingCallId] = useState<string | null>(null);

  /* Voicemail drop state */
  const [vmDropDialogOpen, setVmDropDialogOpen] = useState(false);
  const [vmDropCallId, setVmDropCallId] = useState<string | null>(null);
  const [vmDropping, setVmDropping] = useState(false);

  /* Monitor / Live View state */
  const [monitorDialogOpen, setMonitorDialogOpen] = useState(false);
  const [monitorCallId, setMonitorCallId] = useState<string | null>(null);
  const [monitorLoading, setMonitorLoading] = useState(false);
  const [monitorTranscript, setMonitorTranscript] = useState<Array<{ role: string; content: string }>>([]);
  const [monitorStatus, setMonitorStatus] = useState<string>("");
  const monitorIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /* Sentiment per call */
  const [callSentiments, setCallSentiments] = useState<Record<string, SentimentLevel>>({});

  /* ─── Fetch active calls ─── */
  const { data: activeCalls, isLoading } = useQuery({
    queryKey: ["active-calls"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("active_calls")
        .select("*, leads:lead_id(first_name, last_name, phone, note)")
        .order("started_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 5000,
  });

  /* ─── Fetch retell agents for name mapping ─── */
  const { data: retellAgents } = useQuery({
    queryKey: ["retell-agents-map"],
    queryFn: async () => {
      const { data } = await supabase.from("retell_agents").select("agent_id, name");
      return data || [];
    },
    staleTime: 60_000,
  });

  /* ─── Fetch warm transfer numbers ─── */
  const { data: warmTransferNumbers } = useQuery({
    queryKey: ["warm-transfer-numbers"],
    queryFn: async () => {
      const { data } = await supabase
        .from("warm_transfer_numbers")
        .select("*")
        .order("label");
      return data || [];
    },
    staleTime: 30_000,
  });

  /* ─── Fetch voicemail templates ─── */
  const { data: voicemailTemplates } = useQuery({
    queryKey: ["voicemail-templates"],
    queryFn: async () => {
      const { data } = await supabase
        .from("voicemail_templates")
        .select("*")
        .eq("is_active", true)
        .order("name");
      return data || [];
    },
    staleTime: 60_000,
  });

  /* ─── Today's historical stats ─── */
  const { data: todayStats } = useQuery({
    queryKey: ["today-call-stats"],
    queryFn: async () => {
      const todayStart = startOfDay(new Date()).toISOString();
      const { data, error } = await supabase
        .from("calls")
        .select("id, duration_seconds, call_status, direction")
        .gte("created_at", todayStart);
      if (error) throw error;
      const calls = data || [];
      const totalCalls = calls.length;
      const completed = calls.filter(c => c.call_status === "completed").length;
      const totalDuration = calls.reduce((s, c) => s + (c.duration_seconds || 0), 0);
      const avgDuration = completed > 0 ? Math.round(totalDuration / completed) : 0;
      const inbound = calls.filter(c => c.direction === "inbound").length;
      const outbound = calls.filter(c => c.direction === "outbound").length;
      return { totalCalls, completed, avgDuration, totalDuration, inbound, outbound };
    },
    refetchInterval: 30_000,
  });

  /* ─── Agent name lookup ─── */
  const getAgentName = useCallback((agentId: string | null) => {
    if (!agentId) return "—";
    const agent = retellAgents?.find(a => a.agent_id === agentId);
    return agent?.name || agentId.slice(0, 12) + "…";
  }, [retellAgents]);

  /* ─── Realtime subscription ─── */
  useEffect(() => {
    const channel = supabase
      .channel("active-calls-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "active_calls" }, () => {
        queryClient.invalidateQueries({ queryKey: ["active-calls"] });
        queryClient.invalidateQueries({ queryKey: ["today-call-stats"] });
      })
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  /* ─── Desktop notification on new inbound call ─── */
  useEffect(() => {
    const calls = activeCalls || [];
    if (notificationsEnabled && calls.length > prevCallCountRef.current) {
      const newest = calls[0];
      if (newest && "Notification" in window && Notification.permission === "granted") {
        const lead = newest.leads as any;
        const name = lead ? `${lead.first_name} ${lead.last_name || ""}` : "Unknown";
        new Notification("📞 New Active Call", { body: `Call with ${name}`, icon: "/favicon.ico" });
      }
      try {
        const audio = new Audio("data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdG+Jk5WHbGB3cYqWl4Fxam6Bj5SMeW5zgIuTjXx0eIGKkIh9dniAiY+LfXZ4gImPi312eICJj4t9dniAiY+LfXZ4gImPi312eA==");
        audio.volume = 0.3;
        audio.play().catch(() => {});
      } catch (audioErr) {
        console.debug("Audio alert skipped:", audioErr);
      }
    }
    prevCallCountRef.current = calls.length;
  }, [activeCalls, notificationsEnabled]);

  /* ─── Live transcript WebSocket ─── */
  useEffect(() => {
    if (!transcriptDialogOpen || !transcriptCallId) {
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }

    setLiveTranscript([]);
    
    try {
      const ws = new WebSocket(`wss://api.retellai.com/audio-websocket/${transcriptCallId}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.transcript) {
            if (Array.isArray(msg.transcript)) {
              const parsed = msg.transcript.map((t: any) => ({
                role: t.role === "agent" ? "Agent" : "User",
                content: t.content,
              }));
              setLiveTranscript(parsed);
              // Update sentiment for this call
              if (transcriptCallId) {
                setCallSentiments(prev => ({
                  ...prev,
                  [transcriptCallId]: analyzeSentiment(parsed),
                }));
              }
            }
          }
        } catch (parseErr) {
          console.debug("Invalid WebSocket transcript frame:", parseErr);
        }
      };

      ws.onerror = () => {};
      ws.onclose = () => { wsRef.current = null; };
    } catch (wsErr) {
      console.warn("Live transcript WebSocket error:", wsErr);
    }

    return () => {
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [transcriptDialogOpen, transcriptCallId]);

  const calls = activeCalls || [];
  const inProgress = calls.filter((c) => c.status === "in-progress").length;
  const stats = todayStats || { totalCalls: 0, completed: 0, avgDuration: 0, totalDuration: 0, inbound: 0, outbound: 0 };

  /* ─── End Call handler ─── */
  const handleEndCall = async (retellCallId: string, leadId: string | null) => {
    setEndingCallId(retellCallId);
    try {
      const { data, error } = await supabase.functions.invoke("retell-cancel-call", {
        body: { call_id: retellCallId },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      toast.success("Call ended successfully");
      queryClient.invalidateQueries({ queryKey: ["active-calls"] });

      const { data: callRecord } = await supabase
        .from("calls")
        .select("id")
        .eq("retell_call_id", retellCallId)
        .maybeSingle();

      if (callRecord) {
        setDispositionCallId(callRecord.id);
        setDispositionLeadId(leadId);
        setDispositionOpen(true);
      }
    } catch (err: any) {
      toast.error(`End call failed: ${err.message}`);
    } finally {
      setEndingCallId(null);
    }
  };

  /* ─── Transfer handler ─── */
  const handleTransfer = async () => {
    if (!transferCallId || !transferNumber) return;
    setTransferring(true);
    try {
      const { data, error } = await supabase.functions.invoke("retell-transfer", {
        body: {
          call_id: transferCallId,
          transfer_number: transferNumber,
          user_id: (await supabase.auth.getUser()).data.user?.id,
          lead_id: transferLeadId,
          transfer_label: transferLabel || transferNumber,
        },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      toast.success("Call transferred successfully");
      setTransferDialogOpen(false);
      setTransferNumber("");
      setTransferLabel("");
      queryClient.invalidateQueries({ queryKey: ["active-calls"] });
    } catch (err: any) {
      toast.error(`Transfer failed: ${err.message}`);
    } finally {
      setTransferring(false);
    }
  };

  /* ─── Mute/Unmute handler ─── */
  const handleToggleMute = async (retellCallId: string) => {
    const currentlyMuted = mutedCalls[retellCallId] || false;
    setMutingCallId(retellCallId);
    try {
      const { data, error } = await supabase.functions.invoke("retell-mute-call", {
        body: { call_id: retellCallId, mute: !currentlyMuted },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      setMutedCalls(prev => ({ ...prev, [retellCallId]: !currentlyMuted }));
      toast.success(!currentlyMuted ? "Call muted" : "Call unmuted");
    } catch (err: any) {
      toast.error(`Mute failed: ${err.message}`);
    } finally {
      setMutingCallId(null);
    }
  };

  /* ─── Monitor handler (Live View — polls get-call for transcript) ─── */
  const handleStartMonitor = useCallback(() => {
    if (!monitorCallId) return;
    setMonitorLoading(true);
    setMonitorTranscript([]);
    setMonitorStatus("");

    const poll = async () => {
      try {
        const { data, error } = await supabase.functions.invoke("retell-monitor-call", {
          body: { call_id: monitorCallId },
        });
        if (error || data?.error) {
          console.error("Monitor poll error:", data?.error || error?.message);
          return;
        }
        const callData = data?.data;
        if (callData) {
          setMonitorStatus(callData.call_status || callData.status || "");
          if (Array.isArray(callData.transcript_object)) {
            const parsed = callData.transcript_object.map((t: any) => ({
              role: t.role === "agent" ? "Agent" : "User",
              content: t.content,
            }));
            setMonitorTranscript(parsed);
            if (monitorCallId) {
              setCallSentiments(prev => ({ ...prev, [monitorCallId]: analyzeSentiment(parsed) }));
            }
          } else if (typeof callData.transcript === "string" && callData.transcript) {
            setMonitorTranscript([{ role: "System", content: callData.transcript }]);
          }
        }
      } catch (err) {
        console.error("Monitor poll exception:", err);
      } finally {
        setMonitorLoading(false);
      }
    };

    poll();
    monitorIntervalRef.current = setInterval(poll, 4000);
  }, [monitorCallId]);

  const handleStopMonitor = useCallback(() => {
    if (monitorIntervalRef.current) {
      clearInterval(monitorIntervalRef.current);
      monitorIntervalRef.current = null;
    }
    setMonitorDialogOpen(false);
    setMonitorCallId(null);
    setMonitorTranscript([]);
    setMonitorStatus("");
    toast.info("Live view closed");
  }, []);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (monitorIntervalRef.current) clearInterval(monitorIntervalRef.current);
    };
  }, []);

  /* ─── Load existing lead note when opening notes dialog ─── */
  const openNotesDialog = async (call: any) => {
    setNotesCallId(call.retell_call_id);
    setNotesDialogOpen(true);
    setLoadingNote(true);

    const lead = call.leads as any;
    if (lead?.note) {
      setNoteText(lead.note);
    } else if (call.lead_id) {
      const { data } = await supabase
        .from("leads")
        .select("note")
        .eq("id", call.lead_id)
        .maybeSingle();
      setNoteText(data?.note || "");
    } else {
      setNoteText("");
    }
    setLoadingNote(false);
  };

  /* ─── Save note to lead ─── */
  const handleSaveNote = async () => {
    if (!notesCallId || !noteText.trim()) return;
    setSavingNote(true);
    try {
      const call = calls.find(c => c.retell_call_id === notesCallId);
      if (!call?.lead_id) throw new Error("No lead associated");
      const { error } = await supabase
        .from("leads")
        .update({ note: noteText.trim() })
        .eq("id", call.lead_id);
      if (error) throw error;
      toast.success("Note saved to lead");
      setNotesDialogOpen(false);
      setNoteText("");
    } catch (err: any) {
      toast.error(`Save failed: ${err.message}`);
    } finally {
      setSavingNote(false);
    }
  };

  /* ─── Toggle notifications ─── */
  const toggleNotifications = async () => {
    if (!notificationsEnabled) {
      if ("Notification" in window) {
        const perm = await Notification.requestPermission();
        if (perm === "granted") {
          setNotificationsEnabled(true);
          toast.success("Desktop notifications enabled");
        } else {
          toast.error("Notification permission denied");
        }
      }
    } else {
      setNotificationsEnabled(false);
      toast.info("Desktop notifications disabled");
    }
  };

  const transcriptCall = calls.find(c => c.retell_call_id === transcriptCallId);
  const monitorCallData = calls.find(c => c.retell_call_id === monitorCallId);

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  /* ─── Auto-cleanup stale active_calls (>5 min old) on mount + every 60s ─── */
  useEffect(() => {
    const cleanupStale = async () => {
      const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      const { error, count } = await supabase
        .from("active_calls")
        .delete()
        .lt("started_at", cutoff);
      if (!error && count && count > 0) {
        console.log(`Cleaned up ${count} stale active_calls records`);
        queryClient.invalidateQueries({ queryKey: ["active-calls"] });
      }
    };
    cleanupStale();
    const interval = setInterval(cleanupStale, 60_000);
    return () => clearInterval(interval);
  }, [queryClient]);

  const clearAllActiveCalls = async () => {
    const { error, count } = await supabase
      .from("active_calls")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000"); // delete all rows
    if (error) {
      toast.error("Failed to clear calls");
    } else {
      toast.success(`Cleared ${count ?? 0} active call records`);
      queryClient.invalidateQueries({ queryKey: ["active-calls"] });
    }
  };

  return (
    <DashboardLayout title="Active Calls" subtitle="Real-time call monitoring">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* ─── Connection & Notification bar ─── */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ConnectionIndicator connected={realtimeConnected} />
            {calls.length > 0 && (
              <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={clearAllActiveCalls}>
                <XCircle className="h-3.5 w-3.5" /> Clear All Stale
              </Button>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={toggleNotifications}
          >
            {notificationsEnabled ? (
              <><Bell className="h-3.5 w-3.5 text-primary" /> Alerts On</>
            ) : (
              <><BellOff className="h-3.5 w-3.5 text-muted-foreground" /> Alerts Off</>
            )}
          </Button>
        </div>

        {/* ─── Live KPI Cards ─── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Active</p>
              </div>
              <p className="text-xl font-bold">{calls.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Activity className="h-3.5 w-3.5 text-green-500" />
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">In Progress</p>
              </div>
              <p className="text-xl font-bold text-green-600">{inProgress}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Ringing</p>
              </div>
              <p className="text-xl font-bold">{calls.length - inProgress}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Today Total</p>
              </div>
              <p className="text-xl font-bold">{stats.totalCalls}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Avg Duration</p>
              </div>
              <p className="text-xl font-bold">{formatDuration(stats.avgDuration)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <PhoneIncoming className="h-3.5 w-3.5 text-blue-500" />
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">In / Out</p>
              </div>
              <p className="text-xl font-bold">{stats.inbound} / {stats.outbound}</p>
            </CardContent>
          </Card>
        </div>

        {/* ─── Live Calls Table ─── */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              Live Calls
            </CardTitle>
          </CardHeader>
          <CardContent>
            {calls.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dir</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Agent</TableHead>
                    <TableHead>Sentiment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Started</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {calls.map((call: any) => {
                    const lead = call.leads as any;
                    const isEnding = endingCallId === call.retell_call_id;
                    const direction = (call as any).direction || "outbound";
                    const isMuted = mutedCalls[call.retell_call_id] || false;
                    const isMuting = mutingCallId === call.retell_call_id;
                    const sentiment = callSentiments[call.retell_call_id] || "neutral";
                    return (
                      <TableRow key={call.id}>
                        {/* ── Direction badge ── */}
                        <TableCell>
                          <Badge variant="outline" className="gap-1 text-[10px]">
                            {direction === "inbound" ? (
                              <><PhoneIncoming className="h-3 w-3 text-blue-500" /> In</>
                            ) : (
                              <><PhoneOutgoing className="h-3 w-3 text-primary" /> Out</>
                            )}
                          </Badge>
                        </TableCell>
                        {/* ── Contact ── */}
                        <TableCell className="font-medium">
                          {lead ? `${lead.first_name} ${lead.last_name || ""}` : "Unknown"}
                        </TableCell>
                        {/* ── Phone ── */}
                        <TableCell className="text-muted-foreground text-xs">
                          {call.phone_number || lead?.phone || "—"}
                        </TableCell>
                        {/* ── Agent name ── */}
                        <TableCell className="text-xs">
                          <div className="flex items-center gap-1">
                            <Volume2 className="h-3 w-3 text-muted-foreground" />
                            {getAgentName(call.agent_id)}
                          </div>
                        </TableCell>
                        {/* ── Sentiment ── */}
                        <TableCell>
                          <div className="flex items-center justify-center">
                            <SentimentDot sentiment={sentiment} />
                          </div>
                        </TableCell>
                        {/* ── Status ── */}
                        <TableCell>
                          <Badge variant="outline" className={statusColor[call.status] || ""}>
                            {call.status}
                          </Badge>
                        </TableCell>
                        {/* ── Duration ── */}
                        <TableCell>
                          <LiveTimer startedAt={call.started_at} />
                        </TableCell>
                        {/* ── Started ── */}
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(call.started_at), { addSuffix: true })}
                        </TableCell>
                        {/* ── Actions ── */}
                        <TableCell>
                          <div className="flex items-center gap-1 justify-end flex-wrap">
                            {/* Live View button (replaces Listen-In) */}
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    onClick={() => {
                                      setMonitorCallId(call.retell_call_id);
                                      setMonitorTranscript([]);
                                      setMonitorStatus("");
                                      setMonitorDialogOpen(true);
                                    }}
                                    disabled={call.status !== "in-progress"}
                                  >
                                    <Headphones className="h-3.5 w-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent><p className="text-xs">Live View</p></TooltipContent>
                              </Tooltip>
                            </TooltipProvider>

                            {/* Mute/Unmute toggle */}
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className={`h-7 w-7 ${isMuted ? "text-red-500" : ""}`}
                                    onClick={() => handleToggleMute(call.retell_call_id)}
                                    disabled={call.status !== "in-progress" || isMuting}
                                  >
                                    {isMuting ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : isMuted ? (
                                      <MicOff className="h-3.5 w-3.5" />
                                    ) : (
                                      <Mic className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent><p className="text-xs">{isMuted ? "Unmute" : "Mute"}</p></TooltipContent>
                              </Tooltip>
                            </TooltipProvider>

                            {/* Whisper (disabled — not supported by Retell API) */}
                            {isAdmin && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 opacity-50"
                                      disabled
                                    >
                                      <Radio className="h-3.5 w-3.5" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent><p className="text-xs">Whisper — available via Retell dashboard</p></TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}

                            {/* Barge (disabled — not supported by Retell API) */}
                            {isAdmin && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 opacity-50"
                                      disabled
                                    >
                                      <PhoneCall className="h-3.5 w-3.5" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent><p className="text-xs">Barge — available via Retell dashboard</p></TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}

                            {/* Live transcript button */}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title="View Transcript"
                              onClick={() => {
                                setTranscriptCallId(call.retell_call_id);
                                setTranscriptDialogOpen(true);
                              }}
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                            </Button>
                            {/* Notes button */}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title="Add Note"
                              onClick={() => openNotesDialog(call)}
                            >
                              <StickyNote className="h-3.5 w-3.5" />
                            </Button>
                            {/* Voicemail Drop */}
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    onClick={() => {
                                      setVmDropCallId(call.retell_call_id);
                                      setVmDropDialogOpen(true);
                                    }}
                                    disabled={call.status !== "in-progress"}
                                  >
                                    <Voicemail className="h-3.5 w-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent><p className="text-xs">Drop Voicemail</p></TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                            {/* Transfer */}
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-1 h-7 text-xs"
                              onClick={() => {
                                setTransferCallId(call.retell_call_id);
                                setTransferLeadId(call.lead_id || null);
                                setTransferNumber("");
                                setTransferLabel("");
                                setTransferDialogOpen(true);
                              }}
                              disabled={call.status !== "in-progress"}
                            >
                              <PhoneForwarded className="h-3 w-3" />
                              Transfer
                            </Button>
                            {/* End Call */}
                            <Button
                              variant="destructive"
                              size="sm"
                              className="gap-1 h-7 text-xs"
                              onClick={() => handleEndCall(call.retell_call_id, call.lead_id || null)}
                              disabled={isEnding}
                            >
                              {isEnding ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <XCircle className="h-3 w-3" />
                              )}
                              End
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-12">
                <PhoneOff className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No active calls right now</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Calls will appear here in real-time when the dialer is running
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ─── Today's Stats Panel ─── */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
              Today's Session Stats
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold">{stats.totalCalls}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Total Calls</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-green-600">{stats.completed}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Completed</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{formatDuration(stats.avgDuration)}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Avg Duration</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{formatDuration(stats.totalDuration)}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Total Talk Time</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ─── Live View Dialog (replaces Monitor Dialog) ─── */}
      <Dialog open={monitorDialogOpen} onOpenChange={(open) => {
        if (!open) handleStopMonitor();
        else setMonitorDialogOpen(open);
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Headphones className="h-4 w-4" /> Live View
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {monitorCallData && (
              <div className="text-sm space-y-1">
                <p><strong>Call ID:</strong> <span className="font-mono text-xs">{monitorCallData.retell_call_id}</span></p>
                <p><strong>Contact:</strong> {(() => {
                  const lead = monitorCallData.leads as any;
                  return lead ? `${lead.first_name} ${lead.last_name || ""}` : "Unknown";
                })()}</p>
                <p><strong>Agent:</strong> {getAgentName(monitorCallData.agent_id)}</p>
                {monitorStatus && <p><strong>Status:</strong> {monitorStatus}</p>}
              </div>
            )}
            <Separator />
            <div className="flex items-start gap-2 p-3 rounded-md bg-amber-500/10 border border-amber-500/20">
              <Radio className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
              <div className="text-xs text-amber-800 dark:text-amber-300 space-y-1">
                <p className="font-semibold">Transcript-only view</p>
                <p>Live audio monitoring (listen-in, whisper, barge) is not available via API. This view polls the call transcript every 4 seconds. For audio monitoring, use the <span className="font-medium underline">Retell Dashboard</span> directly.</p>
              </div>
            </div>

            {monitorIntervalRef.current ? (
              <div className="flex items-center gap-2 p-2 rounded-md bg-green-500/10 border border-green-500/20">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500" />
                </span>
                <span className="text-sm text-green-600 font-medium">Watching…</span>
              </div>
            ) : null}

            <ScrollArea className="h-48 border rounded-md p-3">
              {monitorTranscript.length > 0 ? (
                <div className="space-y-1.5">
                  {monitorTranscript.map((line, i) => (
                    <div key={i} className="text-xs">
                      <span className={`font-semibold ${line.role === "Agent" ? "text-primary" : "text-muted-foreground"}`}>
                        {line.role}:
                      </span>{" "}
                      <span>{line.content}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-muted-foreground py-4">
                  {monitorLoading ? (
                    <><Loader2 className="h-3.5 w-3.5 animate-spin" /> <span className="text-xs">Loading transcript…</span></>
                  ) : monitorIntervalRef.current ? (
                    <><Mic className="h-3.5 w-3.5 animate-pulse text-red-500" /> <span className="text-xs">Waiting for transcript…</span></>
                  ) : (
                    <span className="text-xs">Click "Start Live View" to begin</span>
                  )}
                </div>
              )}
            </ScrollArea>
          </div>
          <DialogFooter>
            {!monitorIntervalRef.current ? (
              <>
                <Button variant="outline" onClick={handleStopMonitor}>Cancel</Button>
                <Button onClick={handleStartMonitor} disabled={monitorLoading}>
                  {monitorLoading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Headphones className="h-4 w-4 mr-1" />}
                  Start Live View
                </Button>
              </>
            ) : (
              <Button variant="destructive" onClick={handleStopMonitor}>
                <XCircle className="h-4 w-4 mr-1" />
                Stop Live View
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Transfer Dialog ─── */}
      <Dialog open={transferDialogOpen} onOpenChange={setTransferDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transfer Call to Agent</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {warmTransferNumbers && warmTransferNumbers.length > 0 ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Select a saved transfer destination or enter a custom number.
                </p>
                <Select
                  value={transferNumber}
                  onValueChange={(val) => {
                    setTransferNumber(val);
                    const match = warmTransferNumbers.find(w => w.phone_number === val);
                    setTransferLabel(match?.label || val);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a transfer number..." />
                  </SelectTrigger>
                  <SelectContent>
                    {warmTransferNumbers.map((wt) => (
                      <SelectItem key={wt.id} value={wt.phone_number}>
                        {wt.label} — {wt.phone_number}
                        {wt.is_default && " ⭐"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Separator />
                <p className="text-xs text-muted-foreground">Or enter a custom number:</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Enter the phone number to transfer this live call to a human agent.
              </p>
            )}
            <Input
              placeholder="+1 (555) 123-4567"
              value={transferNumber}
              onChange={(e) => {
                setTransferNumber(e.target.value);
                setTransferLabel(e.target.value);
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleTransfer} disabled={!transferNumber || transferring}>
              {transferring ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <PhoneForwarded className="h-4 w-4 mr-1" />}
              Transfer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Notes Dialog ─── */}
      <Dialog open={notesDialogOpen} onOpenChange={setNotesDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <StickyNote className="h-4 w-4" />
              Call Notes
            </DialogTitle>
          </DialogHeader>
          {loadingNote ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <Textarea
              placeholder="Add notes about this call..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              rows={5}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotesDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveNote} disabled={savingNote || !noteText.trim() || loadingNote}>
              {savingNote && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              Save Note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Live Transcript Dialog ─── */}
      <Dialog open={transcriptDialogOpen} onOpenChange={setTranscriptDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Live Transcript
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-64 border rounded-md p-3">
            {transcriptCall ? (
              <div className="space-y-2 text-sm">
                <p><strong>Call ID:</strong> <span className="font-mono text-xs">{transcriptCall.retell_call_id}</span></p>
                <p><strong>Status:</strong> {transcriptCall.status}</p>
                <p><strong>Started:</strong> {format(new Date(transcriptCall.started_at), "h:mm:ss a")}</p>
                <Separator className="my-2" />
                {liveTranscript.length > 0 ? (
                  <div className="space-y-1.5">
                    {liveTranscript.map((line, i) => (
                      <div key={i} className="text-xs">
                        <span className={`font-semibold ${line.role === "Agent" ? "text-primary" : "text-muted-foreground"}`}>
                          {line.role}:
                        </span>{" "}
                        <span>{line.content}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mic className="h-3.5 w-3.5 animate-pulse text-red-500" />
                    <span className="text-xs">Listening for transcript…</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Call not found.</p>
            )}
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTranscriptDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Call Disposition Dialog ─── */}
      {dispositionCallId && (
        <CallDispositionDialog
          open={dispositionOpen}
          onOpenChange={setDispositionOpen}
          callId={dispositionCallId}
          leadId={dispositionLeadId || undefined}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ["active-calls"] });
            queryClient.invalidateQueries({ queryKey: ["today-call-stats"] });
            setDispositionCallId(null);
            setDispositionLeadId(null);
          }}
        />
      )}

      {/* ─── Voicemail Drop Dialog ─── */}
      <Dialog open={vmDropDialogOpen} onOpenChange={setVmDropDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Voicemail className="h-4 w-4" /> Drop Voicemail
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Select a voicemail template to drop on this call. The AI agent will deliver the message and end the call.
            </p>
            {voicemailTemplates && voicemailTemplates.length > 0 ? (
              <div className="space-y-2">
                {voicemailTemplates.filter(t => t.is_active).map((template) => (
                  <button
                    key={template.id}
                    className="w-full text-left p-3 rounded-lg border border-border hover:border-primary/30 hover:bg-primary/5 transition-colors"
                    onClick={async () => {
                      setVmDropping(true);
                      try {
                        const { data, error } = await supabase.functions.invoke("retell-voicemail-drop", {
                          body: {
                            call_id: vmDropCallId,
                            voicemail_message: template.name,
                          },
                        });
                        if (error || data?.error) throw new Error(data?.error || error?.message);
                        toast.success("Voicemail dropped successfully");
                        setVmDropDialogOpen(false);
                        // Increment uses count
                        await supabase.from("voicemail_templates").update({ uses_count: (template.uses_count || 0) + 1 }).eq("id", template.id);
                      } catch (err: any) {
                        toast.error(`Voicemail drop failed: ${err.message}`);
                      } finally {
                        setVmDropping(false);
                      }
                    }}
                    disabled={vmDropping}
                  >
                    <p className="text-sm font-medium">{template.name}</p>
                    {template.duration_seconds ? (
                      <p className="text-xs text-muted-foreground mt-0.5">{template.duration_seconds}s</p>
                    ) : null}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                No voicemail templates found. Create templates on the Voicemail Drops page.
              </p>
            )}
            {vmDropping && (
              <div className="flex items-center justify-center gap-2 py-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm">Dropping voicemail…</span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVmDropDialogOpen(false)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default ActiveCalls;
