import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Clock, Phone, CheckCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, isPast, isToday } from "date-fns";

const FollowUps = () => {
  const { data: leads } = useQuery({
    queryKey: ["follow-ups"],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("*").not("follow_up", "is", null).not("follow_up", "eq", "").order("follow_up");
      if (error) throw error;
      return data;
    },
  });

  const followUps = leads || [];
  const completed = followUps.filter(l => l.status === "Completed" || l.status === "Done").length;
  const pending = followUps.length - completed;

  return (
    <DashboardLayout title="Follow-Ups" subtitle="Track pending follow-ups">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Total Follow-ups", v: String(followUps.length), i: Clock }, { l: "Pending", v: String(pending), i: Phone }, { l: "Completed", v: String(completed), i: CheckCircle }, { l: "Interested", v: String(followUps.filter(l => l.interested === "Yes").length), i: Phone }].map(s => (
            <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center"><s.i className="h-5 w-5 text-primary" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-xl font-bold font-display">{s.v}</p></div></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Follow-Up Tasks</CardTitle></CardHeader>
          <CardContent>
            {followUps.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Lead</TableHead><TableHead>Phone</TableHead><TableHead>Follow-up</TableHead><TableHead>Status</TableHead><TableHead>Interested</TableHead></TableRow></TableHeader>
                <TableBody>
                  {followUps.map(f => (
                    <TableRow key={f.id}>
                      <TableCell className="font-medium">{f.first_name} {f.last_name}</TableCell>
                      <TableCell className="text-muted-foreground">{f.phone}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">{f.follow_up}</TableCell>
                      <TableCell><Badge variant="secondary">{f.status}</Badge></TableCell>
                      <TableCell>{f.interested || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No follow-ups scheduled</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default FollowUps;
