import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Play } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, isToday } from "date-fns";

const outcomeColor: Record<string, string> = {
  sales_inquiry: "bg-green-500/10 text-green-600", support: "bg-blue-500/10 text-blue-600",
  billing: "bg-yellow-500/10 text-yellow-600", wrong_number: "bg-red-500/10 text-red-600",
  unknown: "bg-muted text-muted-foreground",
};

const CallHistory = () => {
  const { data: calls } = useQuery({
    queryKey: ["call-history"],
    queryFn: async () => {
      const { data, error } = await supabase.from("calls").select("*, leads(first_name, last_name, phone)").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });

  const allCalls = calls || [];
  const todayCalls = allCalls.filter((c) => isToday(new Date(c.created_at))).length;
  const avgDur = allCalls.length ? Math.round(allCalls.reduce((s, c) => s + (c.duration_seconds || 0), 0) / allCalls.length) : 0;

  return (
    <DashboardLayout title="Call History" subtitle="Browse all past calls">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Total Calls", v: String(allCalls.length) }, { l: "Today", v: String(todayCalls) }, { l: "Avg Duration", v: `${Math.floor(avgDur / 60)}:${String(avgDur % 60).padStart(2, "0")}` }, { l: "With Transcript", v: String(allCalls.filter(c => c.transcript).length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Call Log</CardTitle></CardHeader>
          <CardContent>
            {allCalls.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Lead</TableHead><TableHead>Phone</TableHead><TableHead>Date</TableHead><TableHead>Duration</TableHead><TableHead>Intent</TableHead><TableHead>Sentiment</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {allCalls.map((c: any) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.leads?.first_name} {c.leads?.last_name}</TableCell>
                      <TableCell className="text-muted-foreground">{c.leads?.phone}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{format(new Date(c.created_at), "MMM d, h:mm a")}</TableCell>
                      <TableCell>{Math.floor((c.duration_seconds || 0) / 60)}:{String((c.duration_seconds || 0) % 60).padStart(2, "0")}</TableCell>
                      <TableCell><Badge variant="secondary" className={outcomeColor[c.detected_intent || "unknown"] || outcomeColor.unknown}>{c.detected_intent || "unknown"}</Badge></TableCell>
                      <TableCell>{c.sentiment_score != null ? <span className={c.sentiment_score >= 70 ? "text-green-600" : c.sentiment_score >= 50 ? "text-yellow-600" : "text-red-500"}>{c.sentiment_score}%</span> : "—"}</TableCell>
                      <TableCell>{c.recording_url && <Button variant="ghost" size="icon" className="h-7 w-7"><Play className="h-3.5 w-3.5" /></Button>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No calls yet</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default CallHistory;
