import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Phone, MessageSquare, Calendar, Clock, FileText, Tag, UserCheck, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ActivityItem {
  id: string;
  type: "call" | "sms" | "event" | "note" | "tag";
  timestamp: string;
  summary: string;
  meta?: string;
  detail?: string;
  direction?: string;
}

const iconMap: Record<string, any> = {
  call: Phone,
  sms: MessageSquare,
  event: Calendar,
  note: FileText,
  tag: Tag,
};

const colorMap: Record<string, string> = {
  call: "text-primary bg-primary/10",
  sms: "text-blue-500 bg-blue-500/10",
  event: "text-orange-500 bg-orange-500/10",
  note: "text-muted-foreground bg-muted",
  tag: "text-violet-500 bg-violet-500/10",
};

const ActivityTab = ({ leadId }: { leadId: string }) => {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string | null>(null);

  useEffect(() => {
    const fetchActivity = async () => {
      const [callsRes, smsRes, eventsRes, tagsRes] = await Promise.all([
        supabase
          .from("calls")
          .select("id, created_at, duration_seconds, direction, disposition, detected_intent, user_sentiment, transcript, recording_url")
          .eq("lead_id", leadId)
          .order("created_at", { ascending: false }),
        supabase
          .from("sms_messages")
          .select("id, created_at, body, direction, status")
          .eq("lead_id", leadId)
          .order("created_at", { ascending: false }),
        supabase
          .from("calendar_events")
          .select("id, start_time, end_time, title, event_type, notes, booking_source")
          .eq("lead_id", leadId)
          .order("start_time", { ascending: false }),
        supabase
          .from("lead_tags")
          .select("id, created_at, tags(name, color)")
          .eq("lead_id", leadId)
          .order("created_at", { ascending: false }),
      ]);

      const merged: ActivityItem[] = [
        ...(callsRes.data || []).map((c) => {
          const parts: string[] = [];
          if (c.duration_seconds) parts.push(`${Math.floor(c.duration_seconds / 60)}m ${c.duration_seconds % 60}s`);
          if (c.disposition) parts.push(c.disposition);
          if (c.detected_intent) parts.push(c.detected_intent.replace(/_/g, " "));
          return {
            id: c.id,
            type: "call" as const,
            timestamp: c.created_at,
            summary: `${c.direction === "inbound" ? "Inbound" : "Outbound"} call`,
            meta: parts.join(" · ") || undefined,
            detail: c.transcript ? (c.transcript.length > 200 ? c.transcript.slice(0, 200) + "…" : c.transcript) : undefined,
            direction: c.direction,
          };
        }),
        ...(smsRes.data || []).map((s) => ({
          id: s.id,
          type: "sms" as const,
          timestamp: s.created_at,
          summary: s.body.length > 120 ? s.body.slice(0, 120) + "…" : s.body,
          meta: `${s.direction} · ${s.status || "sent"}`,
          direction: s.direction,
        })),
        ...(eventsRes.data || []).map((e) => ({
          id: e.id,
          type: "event" as const,
          timestamp: e.start_time,
          summary: e.title,
          meta: [e.event_type, e.booking_source].filter(Boolean).join(" · ") || undefined,
          detail: e.notes || undefined,
        })),
        ...(tagsRes.data || []).map((t: any) => ({
          id: t.id,
          type: "tag" as const,
          timestamp: t.created_at,
          summary: `Tagged: ${t.tags?.name || "Unknown"}`,
        })),
      ];

      merged.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setItems(merged);
      setLoading(false);
    };
    fetchActivity();
  }, [leadId]);

  if (loading) return <div className="flex justify-center py-12"><div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  const types = ["call", "sms", "event", "tag"];
  const filtered = filter ? items.filter((i) => i.type === filter) : items;

  if (items.length === 0) return (
    <div className="text-center py-12 text-muted-foreground">
      <Clock className="h-8 w-8 mx-auto mb-2 opacity-40" />
      <p>No activity yet.</p>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Filter chips */}
      <div className="flex items-center gap-2 flex-wrap">
        <Button
          variant={filter === null ? "default" : "outline"}
          size="sm"
          className="h-7 text-xs"
          onClick={() => setFilter(null)}
        >
          All ({items.length})
        </Button>
        {types.map((t) => {
          const count = items.filter((i) => i.type === t).length;
          if (count === 0) return null;
          const Icon = iconMap[t];
          return (
            <Button
              key={t}
              variant={filter === t ? "default" : "outline"}
              size="sm"
              className="h-7 text-xs gap-1"
              onClick={() => setFilter(filter === t ? null : t)}
            >
              <Icon className="h-3 w-3" /> {t.charAt(0).toUpperCase() + t.slice(1)} ({count})
            </Button>
          );
        })}
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-[17px] top-2 bottom-2 w-px bg-border" />

        {filtered.map((item, idx) => {
          const Icon = iconMap[item.type];
          return (
            <div key={`${item.type}-${item.id}`} className="relative flex gap-3 pb-4 last:pb-0">
              {/* Icon dot */}
              <div className={`relative z-10 h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${colorMap[item.type]}`}>
                <Icon className="h-4 w-4" />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 pt-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-foreground font-medium">{item.summary}</p>
                  {item.direction && (
                    <Badge variant="outline" className="text-[10px] shrink-0 gap-0.5">
                      <ArrowRight className={`h-2.5 w-2.5 ${item.direction === "inbound" ? "rotate-180" : ""}`} />
                      {item.direction}
                    </Badge>
                  )}
                </div>
                {item.meta && (
                  <p className="text-xs text-muted-foreground mt-0.5">{item.meta}</p>
                )}
                {item.detail && (
                  <p className="text-xs text-muted-foreground/70 mt-1 bg-muted/50 rounded p-2 line-clamp-3">{item.detail}</p>
                )}
                <span className="text-[10px] text-muted-foreground/60 mt-1 block">
                  {new Date(item.timestamp).toLocaleString()}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ActivityTab;
