import { forwardRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Play, Download, Mic, Clock, FileText } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { useState } from "react";

const Recordings = () => {
  const [selected, setSelected] = useState<any>(null);

  const { data: calls } = useQuery({
    queryKey: ["recordings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("calls").select("*, leads(first_name, last_name)").not("recording_url", "is", null).not("recording_url", "eq", "").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
  });

  const recordings = calls || [];
  const totalDuration = recordings.reduce((s, c) => s + (c.duration_seconds || 0), 0);

  return (
    <DashboardLayout title="Recordings" subtitle="Listen to call recordings">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Total Recordings", v: String(recordings.length), i: Mic }, { l: "Total Duration", v: `${Math.floor(totalDuration / 3600)}h ${Math.floor((totalDuration % 3600) / 60)}m`, i: Clock }, { l: "Avg Length", v: recordings.length ? `${Math.floor((totalDuration / recordings.length) / 60)}:${String(Math.round((totalDuration / recordings.length) % 60)).padStart(2, "0")}` : "0:00", i: Mic }].map(s => (
            <Card key={s.l}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <s.i className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{s.l}</p>
                  <p className="text-xl font-bold font-display">{s.v}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        {recordings.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recordings.map((r: any) => (
              <Card key={r.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-sm">{r.leads?.first_name} {r.leads?.last_name}</p>
                    <Badge variant="secondary" className="text-xs">{r.detected_intent || "Unknown"}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{format(new Date(r.created_at), "MMM d, h:mm a")}</p>

                  {/* Inline audio player */}
                  {r.recording_url && r.recording_url.trim() !== "" && (
                    <audio controls className="w-full h-8" preload="none">
                      <source src={r.recording_url} />
                    </audio>
                  )}

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{Math.floor((r.duration_seconds || 0) / 60)}:{String((r.duration_seconds || 0) % 60).padStart(2, "0")}</span>
                    {r.sentiment_score != null && <span>Sentiment: {r.sentiment_score}%</span>}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => setSelected(r)}>
                      <FileText className="h-3.5 w-3.5 mr-1" />Details
                    </Button>
                    {r.recording_url && r.recording_url.trim() !== "" && (
                      <Button size="sm" variant="ghost" asChild>
                        <a href={r.recording_url} download target="_blank" rel="noopener noreferrer">
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No recordings yet</CardContent></Card>}
      </div>

      <Dialog open={!!selected} onOpenChange={(v) => { if (!v) setSelected(null); }}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">
              Recording — {selected?.leads?.first_name} {selected?.leads?.last_name}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span>{format(new Date(selected.created_at), "MMM d, yyyy h:mm a")}</span>
                <span>•</span>
                <span>{Math.floor((selected.duration_seconds || 0) / 60)}:{String((selected.duration_seconds || 0) % 60).padStart(2, "0")}</span>
              </div>

              {selected.recording_url && selected.recording_url.trim() !== "" && (
                <div className="space-y-1">
                  <p className="text-xs font-medium flex items-center gap-1.5"><Play className="h-3.5 w-3.5" />Recording</p>
                  <audio controls className="w-full h-10" preload="none" key={selected.recording_url}>
                    <source src={selected.recording_url} />
                    Your browser does not support audio playback.
                  </audio>
                </div>
              )}

              {selected.transcript && selected.transcript.trim() !== "" ? (
                <div className="space-y-1">
                  <p className="text-xs font-medium flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" />Transcript</p>
                  <pre className="text-sm whitespace-pre-wrap leading-relaxed text-foreground/90 bg-muted/50 rounded-lg p-3 max-h-60 overflow-y-auto">
                    {selected.transcript}
                  </pre>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No transcript available.</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Recordings;