import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Phone, Play, Pause, ChevronDown, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

const InlineAudioPlayer = ({ url }: { url: string }) => {
  const [playing, setPlaying] = useState(false);
  const [audio] = useState(() => new Audio(url));

  const toggle = () => {
    if (playing) {
      audio.pause();
    } else {
      audio.play();
      audio.onended = () => setPlaying(false);
    }
    setPlaying(!playing);
  };

  return (
    <Button variant="ghost" size="sm" onClick={toggle} className="h-7 px-2 gap-1">
      {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
      <span className="text-xs">{playing ? "Pause" : "Play"}</span>
    </Button>
  );
};

const TranscriptView = ({ transcript }: { transcript: string }) => {
  // Try to parse speaker labels: "Agent: ...\nUser: ..."
  const lines = transcript.split("\n").filter(Boolean);
  return (
    <div className="space-y-2 p-3 bg-muted/30 rounded-md text-xs">
      {lines.map((line, i) => {
        const isAgent = line.toLowerCase().startsWith("agent:");
        const isUser = line.toLowerCase().startsWith("user:") || line.toLowerCase().startsWith("caller:");
        return (
          <div key={i} className="flex gap-2">
            {(isAgent || isUser) ? (
              <>
                <span className={`font-semibold shrink-0 w-14 ${isAgent ? "text-primary" : "text-foreground"}`}>
                  {isAgent ? "Agent" : "User"}:
                </span>
                <span>{line.replace(/^(agent|user|caller):\s*/i, "")}</span>
              </>
            ) : (
              <span>{line}</span>
            )}
          </div>
        );
      })}
    </div>
  );
};

const CallLogTab = () => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
        <ScrollArea className="max-h-[650px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>Date</TableHead>
                <TableHead>Contact</TableHead>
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
                  const hasTranscript = !!c.transcript;
                  const isExpanded = expandedId === c.id;
                  return (
                    <Collapsible key={c.id} open={isExpanded} onOpenChange={() => setExpandedId(isExpanded ? null : c.id)} asChild>
                      <>
                        <CollapsibleTrigger asChild>
                          <TableRow className={hasTranscript ? "cursor-pointer hover:bg-muted/50" : ""}>
                            <TableCell className="w-8">
                              {hasTranscript && <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`} />}
                            </TableCell>
                            <TableCell className="text-xs">{format(new Date(c.created_at), "MMM d, h:mm a")}</TableCell>
                            <TableCell className="text-sm">{lead ? `${lead.first_name} ${lead.last_name || ""}` : "—"}</TableCell>
                            <TableCell>{c.duration_seconds || 0}s</TableCell>
                            <TableCell>
                              {c.detected_intent ? (
                                <Badge variant="secondary" className="text-xs capitalize">{c.detected_intent.replace(/_/g, " ")}</Badge>
                              ) : "—"}
                            </TableCell>
                            <TableCell>{c.sentiment_score != null ? `${c.sentiment_score}%` : "—"}</TableCell>
                            <TableCell>{c.call_quality_score != null ? `${c.call_quality_score}%` : "—"}</TableCell>
                            <TableCell>
                              {c.recording_url ? <InlineAudioPlayer url={c.recording_url} /> : "—"}
                            </TableCell>
                          </TableRow>
                        </CollapsibleTrigger>
                        {hasTranscript && (
                          <CollapsibleContent asChild>
                            <TableRow>
                              <TableCell colSpan={8} className="p-4">
                                <TranscriptView transcript={c.transcript!} />
                              </TableCell>
                            </TableRow>
                          </CollapsibleContent>
                        )}
                      </>
                    </Collapsible>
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

export default CallLogTab;
