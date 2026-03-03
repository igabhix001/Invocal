import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Download, Mic, Clock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

const Recordings = () => {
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
            <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center"><s.i className="h-5 w-5 text-primary" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-xl font-bold font-display">{s.v}</p></div></CardContent></Card>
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
                  <div className="h-10 bg-muted rounded-md flex items-center px-3"><div className="w-full h-1 bg-primary/20 rounded-full" /></div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{Math.floor((r.duration_seconds || 0) / 60)}:{String((r.duration_seconds || 0) % 60).padStart(2, "0")}</span>
                    {r.sentiment_score != null && <span>Sentiment: {r.sentiment_score}%</span>}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1"><Play className="h-3.5 w-3.5 mr-1" />Play</Button>
                    <Button size="sm" variant="ghost"><Download className="h-3.5 w-3.5" /></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No recordings yet</CardContent></Card>}
      </div>
    </DashboardLayout>
  );
};

export default Recordings;
