import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { Brain, Sparkles, Loader2 } from "lucide-react";
import AIChatPanel from "@/components/AIChatPanel";

interface AiTabProps {
  lead: any;
  setLead: (fn: (prev: any) => any) => void;
}

const AiTab = ({ lead, setLead }: AiTabProps) => {
  const [scoring, setScoring] = useState(false);
  const [showChat, setShowChat] = useState(false);

  const handleAIScore = async () => {
    setScoring(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { type: "score", lead },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      await supabase.from("leads").update({ ai_score: data.score }).eq("id", lead.id);
      setLead((prev: any) => ({ ...prev, ai_score: data.score }));
      toast.success(`Score: ${data.score}/100 — ${data.reasoning}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to score");
    }
    setScoring(false);
  };

  return (
    <div className="space-y-4">
      {/* Actions */}
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={handleAIScore} disabled={scoring}>
          {scoring ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Brain className="h-4 w-4 mr-1" />}
          AI Score
        </Button>
        <Button variant="outline" size="sm" onClick={() => setShowChat(!showChat)}>
          <Sparkles className="h-4 w-4 mr-1" />
          {showChat ? "Hide Chat" : "AI Call Prep"}
        </Button>
      </div>

      {/* Score */}
      {lead.ai_score != null && (
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-primary font-medium mb-1">
              <Brain className="h-3.5 w-3.5" /> AI Score
            </div>
            <p className="text-2xl font-bold text-foreground">{lead.ai_score}<span className="text-sm text-muted-foreground">/100</span></p>
          </CardContent>
        </Card>
      )}

      {/* Summary */}
      {lead.ai_summary && (
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-primary font-medium mb-2">
              <Sparkles className="h-3.5 w-3.5" /> AI Summary
            </div>
            <p className="text-sm text-foreground/90">{lead.ai_summary}</p>
          </CardContent>
        </Card>
      )}

      {/* Chat Panel */}
      {showChat && (
        <div className="border border-border rounded-lg overflow-hidden h-[500px]">
          <AIChatPanel lead={lead} onClose={() => setShowChat(false)} />
        </div>
      )}
    </div>
  );
};

export default AiTab;
