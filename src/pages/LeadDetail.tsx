import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  ArrowLeft, Phone, Clock, User, Calendar, MessageSquare, Sparkles, Brain, Loader2, Search,
} from "lucide-react";
import AIChatPanel from "@/components/AIChatPanel";
import type { CallRecord } from "@/hooks/useCalls";

const LeadDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [lead, setLead] = useState<any>(null);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [timePreference, setTimePreference] = useState("");
  const [showChat, setShowChat] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [summarizing, setSummarizing] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState<string | null>(null);
  const [callAnalysis, setCallAnalysis] = useState<Record<string, any>>({});

  const fetchLead = useCallback(async () => {
    if (!id) return;
    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !data) {
      toast.error("Lead not found");
      navigate("/");
      return;
    }
    setLead(data);
    setNote(data.note || "");
    setFollowUp(data.follow_up || "");
    setTimePreference(data.time_preference || "");

    const { data: callData } = await supabase
      .from("calls")
      .select("*")
      .eq("lead_id", id)
      .order("created_at", { ascending: false });

    setCalls(
      (callData || []).map((r) => ({
        id: r.id,
        leadId: r.lead_id,
        transcript: r.transcript || "",
        recordingUrl: r.recording_url || "",
        durationSeconds: r.duration_seconds || 0,
        createdAt: r.created_at,
      }))
    );
    setLoading(false);
  }, [id, navigate]);

  useEffect(() => {
    fetchLead();
  }, [fetchLead]);

  const handleSave = async () => {
    if (!id) return;
    const { error } = await supabase
      .from("leads")
      .update({ note, follow_up: followUp, time_preference: timePreference })
      .eq("id", id);

    if (error) {
      toast.error("Failed to save");
    } else {
      toast.success("Lead updated");
    }
  };

  const handleAIScore = async () => {
    if (!lead) return;
    setScoring(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { type: "score", lead },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const score = data.score;
      const reasoning = data.reasoning;

      await supabase.from("leads").update({ ai_score: score }).eq("id", lead.id);
      setLead((prev: any) => ({ ...prev, ai_score: score }));
      toast.success(`Score: ${score}/100 — ${reasoning}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to score lead");
    }
    setScoring(false);
  };

  const handleSummarize = async (call: CallRecord) => {
    if (!call.transcript) {
      toast.info("No transcript to summarize");
      return;
    }
    setSummarizing(call.id);
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { type: "summarize", transcript: call.transcript },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const summary = data.result;
      await supabase.from("leads").update({ ai_summary: summary }).eq("id", lead.id);
      setLead((prev: any) => ({ ...prev, ai_summary: summary }));
      toast.success("Summary generated!");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to summarize");
    }
    setSummarizing(null);
  };

  const handleAnalyzeCall = async (call: CallRecord) => {
    if (!call.transcript) {
      toast.info("No transcript to analyze");
      return;
    }
    setAnalyzing(call.id);
    try {
      const { data, error } = await supabase.functions.invoke("intent-router", {
        body: { type: "analyze_call", transcript: call.transcript, call_id: call.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setCallAnalysis((prev) => ({ ...prev, [call.id]: data }));
      toast.success(`Intent: ${data.intent} | Sentiment: ${data.sentiment_score} | Quality: ${data.call_quality_score}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Analysis failed");
    }
    setAnalyzing(null);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!lead) return null;

  const statusColor: Record<string, string> = {
    "Waiting to be called": "bg-[hsl(var(--status-waiting))]/10 text-[hsl(var(--status-waiting))]",
    Called: "bg-[hsl(var(--status-success))]/10 text-[hsl(var(--status-success))]",
    Failed: "bg-[hsl(var(--status-failed))]/10 text-[hsl(var(--status-failed))]",
  };

  return (
    <div className="min-h-screen bg-background flex">
      <div className={`flex-1 ${showChat ? "max-w-3xl" : "max-w-3xl mx-auto"} px-4 py-8`}>
        <div className="flex items-center gap-3 mb-8">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold font-display">
              {lead.first_name} {lead.last_name}
            </h1>
            <p className="text-sm text-muted-foreground font-mono">{lead.phone}</p>
          </div>
          <Badge className={statusColor[lead.status] || "bg-secondary text-secondary-foreground"}>
            {lead.status}
          </Badge>
          {lead.ai_score != null && (
            <Badge variant="outline" className="border-primary/30 text-primary">
              Score: {lead.ai_score}/100
            </Badge>
          )}
        </div>

        {/* AI Actions */}
        <div className="flex gap-2 mb-6 flex-wrap">
          <Button variant="outline" size="sm" onClick={handleAIScore} disabled={scoring}>
            {scoring ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Brain className="h-4 w-4 mr-1" />}
            AI Score
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowChat(!showChat)}>
            <Sparkles className="h-4 w-4 mr-1" />
            {showChat ? "Hide AI Chat" : "AI Call Prep"}
          </Button>
        </div>

        {/* AI Summary */}
        {lead.ai_summary && (
          <Card className="mb-6 border-primary/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2 text-xs text-primary font-medium">
                <Sparkles className="h-3.5 w-3.5" />
                AI Summary
              </div>
              <p className="text-sm text-foreground/90">{lead.ai_summary}</p>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {/* Info card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4 text-primary" /> Lead Info
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Reason</span>
                <span>{lead.reason || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Consent</span>
                <span className={lead.consent ? "text-[hsl(var(--status-success))]" : "text-[hsl(var(--status-failed))]"}>
                  {lead.consent ? "Yes" : "No"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Reached</span>
                <span>{lead.reached || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Interested</span>
                <span>{lead.interested || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Created</span>
                <span>{new Date(lead.created_at).toLocaleDateString()}</span>
              </div>
            </CardContent>
          </Card>

          {/* Follow-up card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" /> Follow-up
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs">Follow-up Date</Label>
                <Input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Time Preference</Label>
                <Input value={timePreference} onChange={(e) => setTimePreference(e.target.value)} placeholder="e.g. Morning, Afternoon" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Notes</Label>
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add notes about this lead..." rows={3} />
              </div>
              <Button onClick={handleSave} className="w-full">Save Changes</Button>
            </CardContent>
          </Card>
        </div>

        {/* Call History */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Phone className="h-4 w-4 text-primary" /> Call History
              <Badge variant="outline" className="ml-auto text-xs">{calls.length} calls</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {calls.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-40" />
                <p>No calls recorded yet.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {calls.map((call) => (
                  <div key={call.id} className="border border-border rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-3 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{new Date(call.createdAt).toLocaleString()}</span>
                      <span>•</span>
                      <span>{call.durationSeconds}s</span>
                      {call.transcript && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 text-xs ml-auto"
                            onClick={() => handleSummarize(call)}
                            disabled={summarizing === call.id}
                          >
                            {summarizing === call.id ? (
                              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3 mr-1" />
                            )}
                            Summarize
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 text-xs"
                            onClick={() => handleAnalyzeCall(call)}
                            disabled={analyzing === call.id}
                          >
                            {analyzing === call.id ? (
                              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                            ) : (
                              <Search className="h-3 w-3 mr-1" />
                            )}
                            Analyze
                          </Button>
                        </>
                      )}
                    </div>

                    {/* Analysis results */}
                    {callAnalysis[call.id] && (
                      <div className="mb-3 p-3 rounded-lg bg-accent/50 border border-border text-xs space-y-1">
                        <div className="flex gap-3 flex-wrap">
                          <Badge variant="outline" className="text-xs">Intent: {callAnalysis[call.id].intent}</Badge>
                          <Badge variant="outline" className="text-xs">Sentiment: {callAnalysis[call.id].sentiment_score}</Badge>
                          <Badge variant="outline" className="text-xs">Quality: {callAnalysis[call.id].call_quality_score}/100</Badge>
                        </div>
                        {callAnalysis[call.id].summary && (
                          <p className="text-muted-foreground mt-2">{callAnalysis[call.id].summary}</p>
                        )}
                        {callAnalysis[call.id].objections_detected?.length > 0 && (
                          <p className="text-muted-foreground">Objections: {callAnalysis[call.id].objections_detected.join(", ")}</p>
                        )}
                        {callAnalysis[call.id].action_items?.length > 0 && (
                          <p className="text-muted-foreground">Actions: {callAnalysis[call.id].action_items.join(", ")}</p>
                        )}
                      </div>
                    )}

                    <pre className="text-sm whitespace-pre-wrap font-body leading-relaxed text-foreground/90">
                      {call.transcript || "No transcript available."}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* AI Chat Panel */}
      {showChat && (
        <div className="w-[380px] h-screen sticky top-0">
          <AIChatPanel
            lead={lead}
            onClose={() => setShowChat(false)}
          />
        </div>
      )}
    </div>
  );
};

export default LeadDetail;
