import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Play, FileText, Download, Mic, Clock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, isToday } from "date-fns";
import { useState, useMemo } from "react";

const outcomeColor: Record<string, string> = {
  sales_inquiry: "bg-green-500/10 text-green-600", support: "bg-blue-500/10 text-blue-600",
  billing: "bg-yellow-500/10 text-yellow-600", wrong_number: "bg-red-500/10 text-red-600",
  unknown: "bg-muted text-muted-foreground",
};

const CallHistory = () => {
  const [selected, setSelected] = useState<any>(null);

  const { data: calls } = useQuery({
    queryKey: ["call-history"],
    queryFn: async () => {
      const { data, error } = await supabase.from("calls").select("*, leads(id, first_name, last_name, phone, ai_summary, note)").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });

  const { data: tags } = useQuery({
    queryKey: ["tags"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tags").select("*");
      if (error) throw error;
      return data;
    },
  });

  const { data: leadTags } = useQuery({
    queryKey: ["lead-tags"],
    queryFn: async () => {
      const { data, error } = await supabase.from("lead_tags").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Build lead → tag names map
  const leadTagMap = useMemo(() => {
    const map: Record<string, { name: string; color: string }[]> = {};
    if (!leadTags || !tags) return map;
    for (const lt of leadTags) {
      const tag = tags.find(t => t.id === lt.tag_id);
      if (tag) {
        if (!map[lt.lead_id]) map[lt.lead_id] = [];
        map[lt.lead_id].push({ name: tag.name, color: tag.color || "blue" });
      }
    }
    return map;
  }, [leadTags, tags]);

  const allCalls = calls || [];
  const todayCalls = allCalls.filter((c) => isToday(new Date(c.created_at))).length;
  const avgDur = allCalls.length ? Math.round(allCalls.reduce((s, c) => s + (c.duration_seconds || 0), 0) / allCalls.length) : 0;
  const recordingsCount = allCalls.filter(c => c.recording_url && c.recording_url.trim() !== "").length;
  const totalRecDur = allCalls.filter(c => c.recording_url && c.recording_url.trim() !== "").reduce((s, c) => s + (c.duration_seconds || 0), 0);

  return (
    <DashboardLayout title="Call History" subtitle="Browse all past calls & recordings">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { l: "Total Calls", v: String(allCalls.length), i: Clock },
            { l: "Today", v: String(todayCalls), i: Clock },
            { l: "Avg Duration", v: `${Math.floor(avgDur / 60)}:${String(avgDur % 60).padStart(2, "0")}`, i: Clock },
            { l: "With Transcript", v: String(allCalls.filter(c => c.transcript && c.transcript.trim()).length), i: FileText },
            { l: "Recordings", v: String(recordingsCount), i: Mic },
            { l: "Recording Time", v: `${Math.floor(totalRecDur / 3600)}h ${Math.floor((totalRecDur % 3600) / 60)}m`, i: Mic },
          ].map(s => (
            <Card key={s.l}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <s.i className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{s.l}</p>
                  <p className="text-lg font-bold font-display">{s.v}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Call Log</CardTitle></CardHeader>
          <CardContent>
            {allCalls.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contact</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Tags</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Intent</TableHead>
                    <TableHead>Sentiment</TableHead>
                    <TableHead>Notes / Summary</TableHead>
                    <TableHead>Recording</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allCalls.map((c: any) => {
                    const cTags = leadTagMap[c.leads?.id] || [];
                    return (
                      <TableRow key={c.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelected(c)}>
                        <TableCell className="font-medium">{c.leads?.first_name} {c.leads?.last_name}</TableCell>
                        <TableCell className="text-muted-foreground">{c.leads?.phone}</TableCell>
                        <TableCell>
                          {cTags.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {cTags.map((t, i) => (
                                <span key={i} className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">{t.name}</span>
                              ))}
                            </div>
                          ) : <span className="text-muted-foreground/30">—</span>}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs">{format(new Date(c.created_at), "MMM d, h:mm a")}</TableCell>
                        <TableCell>{Math.floor((c.duration_seconds || 0) / 60)}:{String((c.duration_seconds || 0) % 60).padStart(2, "0")}</TableCell>
                        <TableCell><Badge variant="secondary" className={outcomeColor[c.detected_intent || "unknown"] || outcomeColor.unknown}>{(c.detected_intent || "unknown").replace(/_/g, " ")}</Badge></TableCell>
                        <TableCell>{c.sentiment_score != null ? <span className={c.sentiment_score >= 70 ? "text-green-600" : c.sentiment_score >= 50 ? "text-yellow-600" : "text-red-500"}>{c.sentiment_score}%</span> : "—"}</TableCell>
                        <TableCell className="max-w-[200px]">
                          {c.leads?.ai_summary ? (
                            <span className="text-xs text-muted-foreground line-clamp-2" title={c.leads.ai_summary}>{c.leads.ai_summary}</span>
                          ) : c.leads?.note ? (
                            <span className="text-xs text-muted-foreground line-clamp-2" title={c.leads.note}>{c.leads.note}</span>
                          ) : <span className="text-muted-foreground/30">—</span>}
                        </TableCell>
                        <TableCell>
                          {c.recording_url && c.recording_url.trim() !== "" ? (
                            <Mic className="h-3.5 w-3.5 text-primary" />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {(c.recording_url || c.transcript) && (
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); setSelected(c); }}>
                              {c.recording_url ? <Play className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No calls yet</p>}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!selected} onOpenChange={(v) => { if (!v) setSelected(null); }}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">
              Call — {selected?.leads?.first_name} {selected?.leads?.last_name}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>{format(new Date(selected.created_at), "MMM d, yyyy h:mm a")}</span>
                <span>•</span>
                <span>{Math.floor((selected.duration_seconds || 0) / 60)}:{String((selected.duration_seconds || 0) % 60).padStart(2, "0")}</span>
                {selected.detected_intent && <><span>•</span><Badge variant="secondary" className="text-xs">{selected.detected_intent.replace(/_/g, " ")}</Badge></>}
                {selected.sentiment_score != null && (
                  <>
                    <span>•</span>
                    <span className={selected.sentiment_score >= 70 ? "text-green-600" : selected.sentiment_score >= 50 ? "text-yellow-600" : "text-red-500"}>
                      Sentiment: {selected.sentiment_score}%
                    </span>
                  </>
                )}
              </div>

              {/* AI Summary */}
              {selected.leads?.ai_summary && (
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                  <p className="text-xs font-medium text-primary mb-1">AI Summary</p>
                  <p className="text-sm text-foreground/90">{selected.leads.ai_summary}</p>
                </div>
              )}

              {/* Tags */}
              {leadTagMap[selected.leads?.id]?.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {leadTagMap[selected.leads.id].map((t, i) => (
                    <Badge key={i} variant="outline" className="text-xs">{t.name}</Badge>
                  ))}
                </div>
              )}

              {selected.recording_url && selected.recording_url.trim() !== "" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium flex items-center gap-1.5"><Play className="h-3.5 w-3.5" />Recording</p>
                    <Button size="sm" variant="outline" asChild>
                      <a href={selected.recording_url} download target="_blank" rel="noopener noreferrer">
                        <Download className="h-3.5 w-3.5 mr-1" />Download
                      </a>
                    </Button>
                  </div>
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

export default CallHistory;
