import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Clock, Sparkles, Search, Loader2, MessageSquare } from "lucide-react";
import type { CallRecord } from "@/hooks/useCalls";
import AudioWaveformPlayer from "@/components/AudioWaveformPlayer";

interface CallsTabProps {
  calls: CallRecord[];
  lead: any;
  setLead: (fn: (prev: any) => any) => void;
}

const CallsTab = ({ calls, lead, setLead }: CallsTabProps) => {
  const [summarizing, setSummarizing] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState<string | null>(null);
  const [callAnalysis, setCallAnalysis] = useState<Record<string, any>>({});

  const handleSummarize = async (call: CallRecord) => {
    if (!call.transcript) { toast.info("No transcript"); return; }
    setSummarizing(call.id);
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { type: "summarize", transcript: call.transcript },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      await supabase.from("leads").update({ ai_summary: data.result }).eq("id", lead.id);
      setLead((prev: any) => ({ ...prev, ai_summary: data.result }));
      toast.success("Summary generated!");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to summarize");
    }
    setSummarizing(null);
  };

  const handleAnalyze = async (call: CallRecord) => {
    if (!call.transcript) { toast.info("No transcript"); return; }
    setAnalyzing(call.id);
    try {
      const { data, error } = await supabase.functions.invoke("intent-router", {
        body: { type: "analyze_call", transcript: call.transcript, call_id: call.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setCallAnalysis((prev) => ({ ...prev, [call.id]: data }));
      toast.success(`Intent: ${data.intent} | Sentiment: ${data.sentiment_score}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Analysis failed");
    }
    setAnalyzing(null);
  };

  if (calls.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-40" />
        <p>No calls recorded yet.</p>
      </div>
    );
  }

  return (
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
                <Button variant="ghost" size="sm" className="h-6 text-xs ml-auto" onClick={() => handleSummarize(call)} disabled={summarizing === call.id}>
                  {summarizing === call.id ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Sparkles className="h-3 w-3 mr-1" />}
                  Summarize
                </Button>
                <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => handleAnalyze(call)} disabled={analyzing === call.id}>
                  {analyzing === call.id ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Search className="h-3 w-3 mr-1" />}
                  Analyze
                </Button>
              </>
            )}
          </div>

          {callAnalysis[call.id] && (
            <div className="mb-3 p-3 rounded-lg bg-accent/50 border border-border text-xs space-y-1">
              <div className="flex gap-3 flex-wrap">
                <Badge variant="outline" className="text-xs">Intent: {callAnalysis[call.id].intent}</Badge>
                <Badge variant="outline" className="text-xs">Sentiment: {callAnalysis[call.id].sentiment_score}</Badge>
                <Badge variant="outline" className="text-xs">Quality: {callAnalysis[call.id].call_quality_score}/100</Badge>
              </div>
              {callAnalysis[call.id].summary && <p className="text-muted-foreground mt-2">{callAnalysis[call.id].summary}</p>}
              {callAnalysis[call.id].objections_detected?.length > 0 && <p className="text-muted-foreground">Objections: {callAnalysis[call.id].objections_detected.join(", ")}</p>}
              {callAnalysis[call.id].action_items?.length > 0 && <p className="text-muted-foreground">Actions: {callAnalysis[call.id].action_items.join(", ")}</p>}
            </div>
          )}

          {call.recordingUrl && call.recordingUrl.trim() !== "" ? (
            <AudioWaveformPlayer
              src={call.recordingUrl}
              transcript={call.transcript || undefined}
              durationSeconds={call.durationSeconds || undefined}
            />
          ) : call.transcript ? (
            <pre className="text-sm whitespace-pre-wrap font-[var(--font-body)] leading-relaxed text-foreground/90">
              {call.transcript}
            </pre>
          ) : (
            <p className="text-sm text-muted-foreground">No transcript available.</p>
          )}
        </div>
      ))}
    </div>
  );
};

export default CallsTab;
