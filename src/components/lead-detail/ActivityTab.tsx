import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Phone, MessageSquare, Calendar, Clock, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface ActivityItem {
  id: string;
  type: "call" | "sms" | "event" | "note";
  timestamp: string;
  summary: string;
  meta?: string;
}

const iconMap = {
  call: Phone,
  sms: MessageSquare,
  event: Calendar,
  note: FileText,
};

const colorMap = {
  call: "text-primary",
  sms: "text-blue-500",
  event: "text-orange-500",
  note: "text-muted-foreground",
};

const ActivityTab = ({ leadId }: { leadId: string }) => {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const [callsRes, smsRes, eventsRes, auditRes] = await Promise.all([
        supabase.from("calls").select("id, created_at, duration_seconds, direction").eq("lead_id", leadId),
        supabase.from("sms_messages").select("id, created_at, body, direction").eq("lead_id", leadId),
        supabase.from("calendar_events").select("id, start_time, title, event_type").eq("lead_id", leadId),
        supabase.from("audit_logs").select("id, created_at, action, level").eq("target", leadId),
      ]);

      const merged: ActivityItem[] = [
        ...(callsRes.data || []).map((c) => ({
          id: c.id,
          type: "call" as const,
          timestamp: c.created_at,
          summary: `${c.direction === "inbound" ? "Inbound" : "Outbound"} call`,
          meta: c.duration_seconds ? `${c.duration_seconds}s` : undefined,
        })),
        ...(smsRes.data || []).map((s) => ({
          id: s.id,
          type: "sms" as const,
          timestamp: s.created_at,
          summary: s.body.length > 80 ? s.body.slice(0, 80) + "…" : s.body,
          meta: s.direction,
        })),
        ...(eventsRes.data || []).map((e) => ({
          id: e.id,
          type: "event" as const,
          timestamp: e.start_time,
          summary: e.title,
          meta: e.event_type || undefined,
        })),
        ...(auditRes.data || []).map((a) => ({
          id: a.id,
          type: "note" as const,
          timestamp: a.created_at,
          summary: a.action,
          meta: a.level || undefined,
        })),
      ];

      merged.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setItems(merged);
      setLoading(false);
    };
    fetch();
  }, [leadId]);

  if (loading) return <div className="flex justify-center py-12"><div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  if (items.length === 0) return <div className="text-center py-12 text-muted-foreground"><Clock className="h-8 w-8 mx-auto mb-2 opacity-40" /><p>No activity yet.</p></div>;

  return (
    <div className="space-y-1">
      {items.map((item) => {
        const Icon = iconMap[item.type];
        return (
          <div key={`${item.type}-${item.id}`} className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
            <div className={`mt-0.5 ${colorMap[item.type]}`}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-foreground">{item.summary}</p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-muted-foreground">{new Date(item.timestamp).toLocaleString()}</span>
                {item.meta && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{item.meta}</Badge>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ActivityTab;
