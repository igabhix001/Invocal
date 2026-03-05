import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Phone, MessageSquare, Calendar, Mail, Clock, ArrowRight, Filter } from "lucide-react";
import { format } from "date-fns";

interface TimelineItem {
  id: string;
  type: "call" | "sms" | "event";
  timestamp: string;
  title: string;
  subtitle?: string;
  direction?: string;
  duration?: number;
}

const typeConfig = {
  call: { icon: Phone, color: "text-primary bg-primary/10", label: "Call" },
  sms: { icon: MessageSquare, color: "text-blue-500 bg-blue-500/10", label: "SMS" },
  event: { icon: Calendar, color: "text-orange-500 bg-orange-500/10", label: "Event" },
};

interface OmnichannelInboxProps {
  leadId: string;
  compact?: boolean;
}

export function OmnichannelInbox({ leadId, compact = false }: OmnichannelInboxProps) {
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [callsRes, smsRes, eventsRes] = await Promise.all([
        supabase
          .from("calls")
          .select("id, created_at, direction, duration_seconds, disposition, session_outcome")
          .eq("lead_id", leadId)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("sms_messages")
          .select("id, created_at, direction, body, status")
          .eq("lead_id", leadId)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("calendar_events")
          .select("id, start_time, title, event_type, notes")
          .eq("lead_id", leadId)
          .order("start_time", { ascending: false })
          .limit(20),
      ]);

      const merged: TimelineItem[] = [
        ...(callsRes.data || []).map((c: any) => ({
          id: c.id,
          type: "call" as const,
          timestamp: c.created_at,
          title: `${c.direction === "inbound" ? "Inbound" : "Outbound"} Call`,
          subtitle: [
            c.duration_seconds ? `${Math.floor(c.duration_seconds / 60)}m ${c.duration_seconds % 60}s` : null,
            c.disposition,
            c.session_outcome ? c.session_outcome.slice(0, 80) : null,
          ].filter(Boolean).join(" · "),
          direction: c.direction,
          duration: c.duration_seconds,
        })),
        ...(smsRes.data || []).map((s: any) => ({
          id: s.id,
          type: "sms" as const,
          timestamp: s.created_at,
          title: s.body.length > 100 ? s.body.slice(0, 100) + "…" : s.body,
          subtitle: `${s.direction} · ${s.status || "sent"}`,
          direction: s.direction,
        })),
        ...(eventsRes.data || []).map((e: any) => ({
          id: e.id,
          type: "event" as const,
          timestamp: e.start_time,
          title: e.title,
          subtitle: e.event_type || undefined,
        })),
      ];

      merged.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setItems(merged);
      setLoading(false);
    };
    load();
  }, [leadId]);

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <div className="h-5 w-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const filtered = filter ? items.filter((i) => i.type === filter) : items;
  const types = ["call", "sms", "event"] as const;

  return (
    <div className="space-y-3">
      {/* Filters */}
      <div className="flex items-center gap-2">
        <Filter className="h-3.5 w-3.5 text-muted-foreground" />
        <Button
          variant={filter === null ? "default" : "outline"}
          size="sm"
          className="h-6 text-[10px] px-2"
          onClick={() => setFilter(null)}
        >
          All ({items.length})
        </Button>
        {types.map((t) => {
          const count = items.filter((i) => i.type === t).length;
          if (count === 0) return null;
          const cfg = typeConfig[t];
          return (
            <Button
              key={t}
              variant={filter === t ? "default" : "outline"}
              size="sm"
              className="h-6 text-[10px] px-2 gap-1"
              onClick={() => setFilter(filter === t ? null : t)}
            >
              <cfg.icon className="h-3 w-3" /> {cfg.label} ({count})
            </Button>
          );
        })}
      </div>

      {/* Timeline */}
      <ScrollArea className={compact ? "max-h-64" : "max-h-[500px]"}>
        {filtered.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Clock className="h-6 w-6 mx-auto mb-2 opacity-40" />
            <p className="text-sm">No interactions yet</p>
          </div>
        ) : (
          <div className="relative pl-6">
            <div className="absolute left-[11px] top-2 bottom-2 w-px bg-border" />
            {filtered.map((item) => {
              const cfg = typeConfig[item.type];
              const Icon = cfg.icon;
              return (
                <div key={`${item.type}-${item.id}`} className="relative flex gap-3 pb-3 last:pb-0">
                  <div className={`absolute left-[-13px] z-10 h-7 w-7 rounded-full flex items-center justify-center shrink-0 ${cfg.color}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex-1 min-w-0 ml-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm">{item.title}</p>
                      {item.direction && (
                        <Badge variant="outline" className="text-[10px] shrink-0 gap-0.5">
                          <ArrowRight className={`h-2.5 w-2.5 ${item.direction === "inbound" ? "rotate-180" : ""}`} />
                          {item.direction}
                        </Badge>
                      )}
                    </div>
                    {item.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                    )}
                    <span className="text-[10px] text-muted-foreground/60">
                      {format(new Date(item.timestamp), "MMM d, h:mm a")}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
