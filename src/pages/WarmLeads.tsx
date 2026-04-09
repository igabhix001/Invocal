import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Flame, Calendar, Star, ThumbsUp, PhoneForwarded, ExternalLink,
  Play, FileText, MessageSquare, Clock, Phone, Mic
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";
import AudioWaveformPlayer from "@/components/AudioWaveformPlayer";

interface WarmLead {
  id: string;
  first_name: string;
  last_name: string | null;
  phone: string;
  email: string | null;
  status: string;
  ai_score: number | null;
  interested: string | null;
  company_name: string | null;
  note: string | null;
  reasons: string[];
  lastCall?: {
    created_at: string;
    duration_seconds: number | null;
    disposition: string | null;
    sentiment_score: number | null;
    detected_intent: string | null;
    recording_url: string | null;
    transcript: string | null;
    direction: string;
  };
  totalCalls: number;
}

const WarmLeads = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<WarmLead | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);

  // Fetch leads with notes
  const { data: leads, isLoading: leadsLoading } = useQuery({
    queryKey: ["warm-leads-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leads")
        .select("id, first_name, last_name, phone, email, status, ai_score, interested, company_name, note, child_name, child_age, child_gender, city, state, address")
        .order("ai_score", { ascending: false, nullsFirst: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch all calls for warm leads (most recent per lead)
  const { data: allCalls } = useQuery({
    queryKey: ["warm-leads-calls"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calls")
        .select("lead_id, created_at, duration_seconds, disposition, sentiment_score, detected_intent, recording_url, transcript, direction")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch bookings
  const { data: bookingLeadIds } = useQuery({
    queryKey: ["warm-leads-bookings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calendar_events")
        .select("booked_by_lead_id")
        .eq("is_booking", true)
        .not("booked_by_lead_id", "is", null);
      if (error) throw error;
      return new Set((data || []).map(e => e.booked_by_lead_id));
    },
    enabled: !!user,
  });

  // Fetch warm transfer lead IDs
  const { data: transferLeadIds } = useQuery({
    queryKey: ["warm-leads-transfers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("target")
        .ilike("action", "%warm transfer%")
        .not("target", "is", null);
      if (error) throw error;
      return new Set((data || []).map(a => a.target));
    },
    enabled: !!user,
  });

  // Build call maps
  const callMaps = useMemo(() => {
    const lastCallMap = new Map<string, WarmLead["lastCall"]>();
    const callCountMap = new Map<string, number>();

    for (const call of allCalls || []) {
      callCountMap.set(call.lead_id, (callCountMap.get(call.lead_id) || 0) + 1);
      if (!lastCallMap.has(call.lead_id)) {
        lastCallMap.set(call.lead_id, {
          created_at: call.created_at,
          duration_seconds: call.duration_seconds,
          disposition: call.disposition,
          sentiment_score: call.sentiment_score,
          detected_intent: call.detected_intent,
          recording_url: call.recording_url,
          transcript: call.transcript,
          direction: call.direction,
        });
      }
    }
    return { lastCallMap, callCountMap };
  }, [allCalls]);

  const warmLeads = useMemo(() => {
    if (!leads) return [];
    const bookings = bookingLeadIds || new Set<string>();
    const transfers = transferLeadIds || new Set<string>();

    const result: WarmLead[] = [];

    for (const lead of leads) {
      const reasons: string[] = [];

      if (lead.ai_score != null && lead.ai_score >= 70) reasons.push("High AI Score");
      if (lead.interested?.toLowerCase() === "yes") reasons.push("Interested");
      if (bookings.has(lead.id)) reasons.push("Has Booking");
      if (transfers.has(lead.id)) reasons.push("Live Transfer");

      if (reasons.length > 0) {
        result.push({
          ...lead,
          reasons,
          lastCall: callMaps.lastCallMap.get(lead.id),
          totalCalls: callMaps.callCountMap.get(lead.id) || 0,
        });
      }
    }

    result.sort((a, b) => {
      if (b.reasons.length !== a.reasons.length) return b.reasons.length - a.reasons.length;
      return (b.ai_score ?? 0) - (a.ai_score ?? 0);
    });

    return result;
  }, [leads, bookingLeadIds, transferLeadIds, callMaps]);

  const isLoading = leadsLoading;

  const reasonIcon: Record<string, typeof Star> = {
    "High AI Score": Star,
    "Interested": ThumbsUp,
    "Has Booking": Calendar,
    "Live Transfer": PhoneForwarded,
  };

  const reasonColor: Record<string, string> = {
    "High AI Score": "bg-yellow-500/10 text-yellow-700 border-yellow-500/30",
    "Interested": "bg-green-500/10 text-green-700 border-green-500/30",
    "Has Booking": "bg-blue-500/10 text-blue-700 border-blue-500/30",
    "Live Transfer": "bg-orange-500/10 text-orange-700 border-orange-500/30",
  };

  const sentimentLabel = (score: number | null | undefined) => {
    if (score == null) return null;
    if (score >= 70) return { text: "Positive", className: "text-green-600" };
    if (score >= 40) return { text: "Neutral", className: "text-yellow-600" };
    return { text: "Negative", className: "text-red-600" };
  };

  const formatDuration = (seconds: number | null | undefined) => {
    if (!seconds) return "—";
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const statCounts = useMemo(() => {
    const counts = { highScore: 0, interested: 0, booked: 0, transferred: 0, withRecording: 0, withNotes: 0 };
    for (const lead of warmLeads) {
      if (lead.reasons.includes("High AI Score")) counts.highScore++;
      if (lead.reasons.includes("Interested")) counts.interested++;
      if (lead.reasons.includes("Has Booking")) counts.booked++;
      if (lead.reasons.includes("Live Transfer")) counts.transferred++;
      if (lead.lastCall?.recording_url) counts.withRecording++;
      if (lead.note) counts.withNotes++;
    }
    return counts;
  }, [warmLeads]);

  return (
    <DashboardLayout title="Warm Leads" subtitle={`${warmLeads.length} leads showing buying signals`}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: "Total Warm", value: warmLeads.length, icon: Flame, color: "text-orange-500" },
            { label: "High AI Score", value: statCounts.highScore, icon: Star, color: "text-yellow-500" },
            { label: "Interested", value: statCounts.interested, icon: ThumbsUp, color: "text-green-500" },
            { label: "Has Booking", value: statCounts.booked, icon: Calendar, color: "text-blue-500" },
            { label: "Live Transfer", value: statCounts.transferred, icon: PhoneForwarded, color: "text-orange-500" },
            { label: "Has Recording", value: statCounts.withRecording, icon: Mic, color: "text-purple-500" },
            { label: "Has Notes", value: statCounts.withNotes, icon: FileText, color: "text-muted-foreground" },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <s.icon className={`h-3.5 w-3.5 ${s.color}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-muted-foreground truncate">{s.label}</p>
                    <p className="text-lg font-bold font-display">{s.value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-6 space-y-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : warmLeads.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Flame className="h-10 w-10 mx-auto text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No warm leads yet</p>
                <p className="text-xs text-muted-foreground">
                  Leads with high AI scores, marked interested, bookings, or live transfers will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8">#</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>AI Score</TableHead>
                      <TableHead>Warm Signals</TableHead>
                      <TableHead>Last Call</TableHead>
                      <TableHead>Sentiment</TableHead>
                      <TableHead>Calls</TableHead>
                      <TableHead>Recording</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {warmLeads.map((lead, idx) => {
                      const sentiment = sentimentLabel(lead.lastCall?.sentiment_score);
                      return (
                        <TableRow
                          key={lead.id}
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => navigate(`/leads/${lead.id}`)}
                        >
                          <TableCell className="text-xs text-muted-foreground">{idx + 1}</TableCell>
                          <TableCell className="font-medium whitespace-nowrap">
                            {lead.first_name} {lead.last_name || ""}
                          </TableCell>
                          <TableCell className="font-mono text-sm">{lead.phone}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{lead.company_name || "—"}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">{lead.status}</Badge>
                          </TableCell>
                          <TableCell>
                            {lead.ai_score != null ? (
                              <span className={`text-sm font-semibold ${lead.ai_score >= 80 ? "text-green-600" : lead.ai_score >= 70 ? "text-yellow-600" : "text-muted-foreground"}`}>
                                {lead.ai_score}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {lead.reasons.map((r) => {
                                const Icon = reasonIcon[r] || Flame;
                                return (
                                  <Badge key={r} variant="outline" className={`text-[10px] gap-1 ${reasonColor[r] || ""}`}>
                                    <Icon className="h-3 w-3" />
                                    {r}
                                  </Badge>
                                );
                              })}
                            </div>
                          </TableCell>
                          {/* Last Call */}
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {lead.lastCall ? (
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {new Date(lead.lastCall.created_at).toLocaleDateString()}
                                </div>
                                <div className="text-[10px]">
                                  {formatDuration(lead.lastCall.duration_seconds)} · {lead.lastCall.direction}
                                </div>
                                {lead.lastCall.disposition && (
                                  <Badge variant="secondary" className="text-[9px] px-1 py-0">{lead.lastCall.disposition}</Badge>
                                )}
                              </div>
                            ) : (
                              <span>No calls</span>
                            )}
                          </TableCell>
                          {/* Sentiment */}
                          <TableCell>
                            {sentiment ? (
                              <div className="text-center">
                                <span className={`text-sm font-semibold ${sentiment.className}`}>
                                  {lead.lastCall?.sentiment_score}
                                </span>
                                <p className={`text-[10px] ${sentiment.className}`}>{sentiment.text}</p>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          {/* Total Calls */}
                          <TableCell className="text-center">
                            <div className="flex items-center gap-1 justify-center">
                              <Phone className="h-3 w-3 text-muted-foreground" />
                              <span className="text-sm font-medium">{lead.totalCalls}</span>
                            </div>
                          </TableCell>
                          {/* Recording */}
                          <TableCell>
                            {lead.lastCall?.recording_url ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 gap-1 text-xs"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPlayingUrl(lead.lastCall!.recording_url);
                                }}
                              >
                                <Play className="h-3 w-3" />
                                Play
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          {/* Notes + Transcript */}
                          <TableCell>
                            <div className="flex items-center gap-1">
                              {lead.note && (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px] gap-1 cursor-pointer max-w-[120px] truncate"
                                  title={lead.note}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedLead(lead);
                                    setTranscriptOpen(true);
                                  }}
                                >
                                  <FileText className="h-3 w-3 shrink-0" />
                                  {lead.note.length > 20 ? lead.note.slice(0, 20) + "…" : lead.note}
                                </Badge>
                              )}
                              {lead.lastCall?.transcript && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  title="View transcript"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedLead(lead);
                                    setTranscriptOpen(true);
                                  }}
                                >
                                  <MessageSquare className="h-3 w-3" />
                                </Button>
                              )}
                              {!lead.note && !lead.lastCall?.transcript && (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); navigate(`/leads/${lead.id}`); }}>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Audio Player Dialog */}
      <Dialog open={!!playingUrl} onOpenChange={() => setPlayingUrl(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-primary" />
              Call Recording
            </DialogTitle>
          </DialogHeader>
          {playingUrl && (
            <div className="py-4">
              <AudioWaveformPlayer src={playingUrl} />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Notes & Transcript Dialog */}
      <Dialog open={transcriptOpen} onOpenChange={setTranscriptOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              {selectedLead ? `${selectedLead.first_name} ${selectedLead.last_name || ""}` : "Details"}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[500px]">
            <div className="space-y-4">
              {selectedLead?.note && (
                <div>
                  <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-1.5">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    Notes
                  </h4>
                  <p className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">{selectedLead.note}</p>
                </div>
              )}
              {selectedLead?.lastCall?.detected_intent && (
                <div>
                  <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-1.5">
                    <Star className="h-4 w-4 text-yellow-500" />
                    Detected Intent
                  </h4>
                  <Badge variant="outline">{selectedLead.lastCall.detected_intent}</Badge>
                </div>
              )}
              {selectedLead?.lastCall?.transcript && (
                <div>
                  <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-1.5">
                    <MessageSquare className="h-4 w-4 text-blue-500" />
                    Last Call Transcript
                  </h4>
                  <div className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3 whitespace-pre-wrap max-h-[300px] overflow-auto">
                    {selectedLead.lastCall.transcript}
                  </div>
                </div>
              )}
              {!selectedLead?.note && !selectedLead?.lastCall?.transcript && (
                <p className="text-sm text-muted-foreground text-center py-4">No notes or transcript available.</p>
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default WarmLeads;
