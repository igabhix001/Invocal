import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Play, SkipForward, Trash2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const CallQueue = () => {
  const { data: leads } = useQuery({
    queryKey: ["call-queue"],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("*").eq("status", "Waiting to be called").order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const queue = leads || [];

  return (
    <DashboardLayout title="Call Queue" subtitle="Leads queued for calling" actions={<Button size="sm"><Play className="h-4 w-4 mr-1" />Start Dialing</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "In Queue", v: String(queue.length) }, { l: "With Consent", v: String(queue.filter(q => q.consent).length) }, { l: "With Time Pref", v: String(queue.filter(q => q.time_preference).length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Queue</CardTitle></CardHeader>
          <CardContent>
            {queue.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Time Pref</TableHead><TableHead>Note</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {queue.map(q => (
                    <TableRow key={q.id}>
                      <TableCell className="font-medium">{q.first_name} {q.last_name}</TableCell>
                      <TableCell className="text-muted-foreground">{q.phone}</TableCell>
                      <TableCell>{q.time_preference || "—"}</TableCell>
                      <TableCell className="text-muted-foreground text-sm max-w-xs truncate">{q.note || "—"}</TableCell>
                      <TableCell className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7"><SkipForward className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No leads in queue</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default CallQueue;
