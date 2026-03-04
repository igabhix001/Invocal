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
import {
  Phone, PhoneOff, Activity, Clock, Users, PhoneForwarded, Loader2,
  PhoneIncoming, PhoneOutgoing, Mic, MicOff, StickyNote, Wifi, WifiOff,
  BarChart3, XCircle, Volume2, Bell, BellOff, MessageSquare
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow, format, startOfDay } from "date-fns";
import { toast } from "sonner";
import CallDispositionDialog from "@/components/CallDispositionDialog";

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

/* ─── Main Component ─── */
const ActiveCalls = () => {
  const queryClient = useQueryClient();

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

  /* ─── Fetch active calls (now includes direction + note from lead) ─── */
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
      } catch {}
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
    
    // Connect to Retell's WebSocket for live transcript
    try {
      const ws = new WebSocket(`wss://api.retellai.com/audio-websocket/${transcriptCallId}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.transcript) {
            // Retell sends transcript updates
            if (Array.isArray(msg.transcript)) {
              setLiveTranscript(msg.transcript.map((t: any) => ({
                role: t.role === "agent" ? "Agent" : "User",
                content: t.content,
              })));
            }
          }
        } catch {}
      };

      ws.onerror = () => {
        // WebSocket may not be available for all call types
      };

      ws.onclose = () => {
        wsRef.current = null;
      };
    } catch {
      // Fallback: no live transcript available
    }

    return () => {
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [transcriptDialogOpen, transcriptCallId]);

  const calls = activeCalls || [];
  const inProgress = calls.filter((c) => c.status === "in-progress").length;
  const stats = todayStats || { totalCalls: 0, completed: 0, avgDuration: 0, totalDuration: 0, inbound: 0, outbound: 0 };

  /* ─── End Call handler (now triggers disposition dialog) ─── */
  const handleEndCall = async (retellCallId: string, leadId: string | null) => {
    setEndingCallId(retellCallId);
    try {
      const { data, error } = await supabase.functions.invoke("retell-cancel-call", {
        body: { call_id: retellCallId },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      toast.success("Call ended successfully");
      queryClient.invalidateQueries({ queryKey: ["active-calls"] });

      // Find the calls table record for this retell call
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

  /* ─── Load existing lead note when opening notes dialog ─── */
  const openNotesDialog = async (call: any) => {
    setNotesCallId(call.retell_call_id);
    setNotesDialogOpen(true);
    setLoadingNote(true);

    const lead = call.leads as any;
    if (lead?.note) {
      setNoteText(lead.note);
    } else if (call.lead_id) {
      // Fetch fresh note from DB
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

  /* ─── Get transcript for a call ─── */
  const transcriptCall = calls.find(c => c.retell_call_id === transcriptCallId);

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  return (
    <DashboardLayout title="Active Calls" subtitle="Real-time call monitoring">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* ─── Connection & Notification bar ─── */}
        <div className="flex items-center justify-between">
          <ConnectionIndicator connected={realtimeConnected} />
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
                    return (
                      <TableRow key={call.id}>
                        {/* ── Direction badge (from DB column) ── */}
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
                          <div className="flex items-center gap-1 justify-end">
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

      {/* ─── Transfer Dialog (with saved warm transfer numbers) ─── */}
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

      {/* ─── Notes Dialog (loads existing notes) ─── */}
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

      {/* ─── Live Transcript Dialog (WebSocket streaming) ─── */}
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

      {/* ─── Call Disposition Dialog (shown after ending a call) ─── */}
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
    </DashboardLayout>
  );
};

export default ActiveCalls;
