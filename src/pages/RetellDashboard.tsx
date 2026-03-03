import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Phone, PhoneCall, PhoneOff, Bot, BarChart3, Settings, Clock,
  Activity, TrendingUp, Mic, Play, Square, Loader2, ExternalLink,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

// ─── Retell Overview Tab ───
const OverviewTab = () => {
  const { data: calls } = useQuery({
    queryKey: ["retell-overview-calls"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calls")
        .select("id, duration_seconds, detected_intent, sentiment_score, call_quality_score, created_at, recording_url")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data || [];
    },
  });

  const totalCalls = calls?.length || 0;
  const totalDuration = calls?.reduce((s, c) => s + (c.duration_seconds || 0), 0) || 0;
  const avgDuration = totalCalls > 0 ? Math.round(totalDuration / totalCalls) : 0;
  const avgSentiment = totalCalls > 0
    ? Math.round((calls?.reduce((s, c) => s + (c.sentiment_score || 0), 0) || 0) / totalCalls)
    : 0;
  const avgQuality = totalCalls > 0
    ? Math.round((calls?.reduce((s, c) => s + (c.call_quality_score || 0), 0) || 0) / totalCalls)
    : 0;
  const withRecording = calls?.filter(c => c.recording_url).length || 0;

  const intentBreakdown: Record<string, number> = {};
  calls?.forEach(c => {
    const intent = c.detected_intent || "unknown";
    intentBreakdown[intent] = (intentBreakdown[intent] || 0) + 1;
  });

  const stats = [
    { label: "Total Calls", value: totalCalls, icon: Phone },
    { label: "Total Minutes", value: Math.round(totalDuration / 60), icon: Clock },
    { label: "Avg Duration", value: `${avgDuration}s`, icon: Activity },
    { label: "Avg Sentiment", value: `${avgSentiment}%`, icon: TrendingUp },
    { label: "Avg Quality", value: `${avgQuality}%`, icon: BarChart3 },
    { label: "Recordings", value: withRecording, icon: Mic },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map(s => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <s.icon className="h-4 w-4 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
              <p className="text-2xl font-bold font-display">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Intent Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {Object.entries(intentBreakdown).sort((a, b) => b[1] - a[1]).map(([intent, count]) => (
                <div key={intent} className="flex items-center justify-between">
                  <Badge variant="secondary" className="text-xs capitalize">{intent.replace(/_/g, " ")}</Badge>
                  <span className="text-sm font-medium">{count}</span>
                </div>
              ))}
              {Object.keys(intentBreakdown).length === 0 && (
                <p className="text-sm text-muted-foreground">No calls yet</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Recent Calls</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(calls || []).slice(0, 8).map(c => (
                <div key={c.id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{format(new Date(c.created_at), "MMM d, h:mm a")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{c.duration_seconds || 0}s</span>
                    {c.detected_intent && (
                      <Badge variant="outline" className="text-xs capitalize">
                        {c.detected_intent.replace(/_/g, " ")}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

// ─── Live Call Tab ───
const LiveCallTab = () => {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [calling, setCalling] = useState(false);
  const [callResult, setCallResult] = useState<any>(null);

  const makeCall = async () => {
    if (!phoneNumber.trim()) {
      toast.error("Enter a phone number");
      return;
    }
    setCalling(true);
    setCallResult(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/retell-call`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ phone_number: phoneNumber }),
        }
      );
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Call failed");
      setCallResult(data.call);
      toast.success("Call completed");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCalling(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <PhoneCall className="h-4 w-4" /> Make Outbound Call
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Phone Number</Label>
            <Input
              placeholder="+1 (555) 123-4567"
              value={phoneNumber}
              onChange={e => setPhoneNumber(e.target.value)}
              disabled={calling}
            />
            <p className="text-xs text-muted-foreground">Uses Retell AI agent configured in Admin Settings</p>
          </div>
          <Button onClick={makeCall} disabled={calling || !phoneNumber.trim()}>
            {calling ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Calling...</>
            ) : (
              <><Phone className="h-4 w-4 mr-2" /> Start Call</>
            )}
          </Button>
        </CardContent>
      </Card>

      {callResult && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Call Result</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-muted-foreground text-xs">Status</p>
                <Badge>{callResult.call_status || callResult.status || "unknown"}</Badge>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Duration</p>
                <p>{callResult.duration_seconds || 0}s</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Call ID</p>
                <p className="font-mono text-xs break-all">{callResult.call_id}</p>
              </div>
              {callResult.recording_url && (
                <div>
                  <p className="text-muted-foreground text-xs">Recording</p>
                  <a href={callResult.recording_url} target="_blank" rel="noreferrer" className="text-primary underline flex items-center gap-1">
                    Listen <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
            {callResult.transcript && (
              <div>
                <p className="text-muted-foreground text-xs mb-1">Transcript</p>
                <ScrollArea className="max-h-48 border rounded-md p-3 bg-muted/30">
                  <p className="text-xs whitespace-pre-wrap">{callResult.transcript}</p>
                </ScrollArea>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

// ─── Agent Config Tab ───
const AgentConfigTab = () => {
  const queryClient = useQueryClient();

  const { data: agentId, isLoading } = useQuery({
    queryKey: ["retell-agent-id"],
    queryFn: async () => {
      const { data } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "retell_agent_id")
        .maybeSingle();
      return data?.value || "";
    },
  });

  const { data: fromNumber } = useQuery({
    queryKey: ["retell-from-number"],
    queryFn: async () => {
      const { data } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "retell_from_number")
        .maybeSingle();
      return data?.value || "";
    },
  });

  const [editAgentId, setEditAgentId] = useState("");
  const [editFromNumber, setEditFromNumber] = useState("");
  const [initialized, setInitialized] = useState(false);

  if (!initialized && !isLoading) {
    setEditAgentId(agentId || "");
    setEditFromNumber(fromNumber || "");
    setInitialized(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      await supabase.from("app_settings").upsert(
        { key: "retell_agent_id", value: editAgentId, updated_by: userId },
        { onConflict: "key" }
      );
      if (editFromNumber) {
        await supabase.from("app_settings").upsert(
          { key: "retell_from_number", value: editFromNumber, updated_by: userId },
          { onConflict: "key" }
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["retell-agent-id"] });
      queryClient.invalidateQueries({ queryKey: ["retell-from-number"] });
      toast.success("Retell configuration saved");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Settings className="h-4 w-4" /> Retell AI Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Agent ID</Label>
            <Input
              placeholder="agent_xxxxxxxxxxxx"
              value={editAgentId}
              onChange={e => setEditAgentId(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Your Retell AI Agent ID from the Retell dashboard</p>
          </div>
          <div className="space-y-2">
            <Label>From Phone Number</Label>
            <Input
              placeholder="+15551234567"
              value={editFromNumber}
              onChange={e => setEditFromNumber(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Caller ID number registered with Retell AI</p>
          </div>
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
            Save Configuration
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">API Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span>RETELL_API_KEY</span>
              <Badge variant="outline" className="text-xs">Configured via Secrets</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>Agent ID</span>
              <Badge variant={agentId ? "default" : "destructive"} className="text-xs">
                {agentId ? "Set" : "Not Set"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>From Number</span>
              <Badge variant={fromNumber ? "default" : "secondary"} className="text-xs">
                {fromNumber ? "Set" : "Using Default"}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// ─── Call Log Tab ───
const CallLogTab = () => {
  const { data: calls, isLoading } = useQuery({
    queryKey: ["retell-call-log"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calls")
        .select("*, leads(first_name, last_name, phone)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data || [];
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">Call Log ({calls?.length || 0} calls)</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="max-h-[600px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Intent</TableHead>
                <TableHead>Sentiment</TableHead>
                <TableHead>Quality</TableHead>
                <TableHead>Recording</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></TableCell></TableRow>
              ) : (calls || []).length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No calls recorded yet</TableCell></TableRow>
              ) : (
                (calls || []).map(c => {
                  const lead = c.leads as any;
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="text-xs">{format(new Date(c.created_at), "MMM d, h:mm a")}</TableCell>
                      <TableCell className="text-sm">{lead ? `${lead.first_name} ${lead.last_name || ""}` : "—"}</TableCell>
                      <TableCell className="text-xs font-mono">{lead?.phone || "—"}</TableCell>
                      <TableCell>{c.duration_seconds || 0}s</TableCell>
                      <TableCell>
                        {c.detected_intent ? (
                          <Badge variant="secondary" className="text-xs capitalize">{c.detected_intent.replace(/_/g, " ")}</Badge>
                        ) : "—"}
                      </TableCell>
                      <TableCell>{c.sentiment_score != null ? `${c.sentiment_score}%` : "—"}</TableCell>
                      <TableCell>{c.call_quality_score != null ? `${c.call_quality_score}%` : "—"}</TableCell>
                      <TableCell>
                        {c.recording_url ? (
                          <a href={c.recording_url} target="_blank" rel="noreferrer" className="text-primary hover:underline text-xs flex items-center gap-1">
                            <Play className="h-3 w-3" /> Listen
                          </a>
                        ) : "—"}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

// ─── Main Page ───
const RetellDashboard = () => (
  <DashboardLayout title="Retell AI" subtitle="AI voice agent dashboard & call management">
    <div className="flex-1 overflow-auto p-4">
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview"><BarChart3 className="h-4 w-4 mr-1.5" />Overview</TabsTrigger>
          <TabsTrigger value="live-call"><PhoneCall className="h-4 w-4 mr-1.5" />Live Call</TabsTrigger>
          <TabsTrigger value="call-log"><Phone className="h-4 w-4 mr-1.5" />Call Log</TabsTrigger>
          <TabsTrigger value="config"><Settings className="h-4 w-4 mr-1.5" />Configuration</TabsTrigger>
        </TabsList>
        <TabsContent value="overview"><OverviewTab /></TabsContent>
        <TabsContent value="live-call"><LiveCallTab /></TabsContent>
        <TabsContent value="call-log"><CallLogTab /></TabsContent>
        <TabsContent value="config"><AgentConfigTab /></TabsContent>
      </Tabs>
    </div>
  </DashboardLayout>
);

export default RetellDashboard;
