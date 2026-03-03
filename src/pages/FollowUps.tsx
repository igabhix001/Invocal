import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Clock, Phone, CheckCircle } from "lucide-react";

const followUps = [
  { lead: "Sarah Connor", type: "Call Back", due: "Today, 2:00 PM", reason: "Requested callback after reviewing proposal", priority: "High", done: false },
  { lead: "Mike Johnson", type: "Email", due: "Today, 4:00 PM", reason: "Send pricing details", priority: "Medium", done: false },
  { lead: "Diana Martinez", type: "Call Back", due: "Tomorrow, 10:00 AM", reason: "Interested in enterprise plan", priority: "High", done: false },
  { lead: "Tom Brown", type: "SMS", due: "Tomorrow, 2:00 PM", reason: "Confirm meeting time", priority: "Low", done: false },
  { lead: "Amy Davis", type: "Call Back", due: "Mar 5, 9:00 AM", reason: "Follow up on trial experience", priority: "Medium", done: false },
  { lead: "Frank Lee", type: "Email", due: "Mar 5, 3:00 PM", reason: "Share case study", priority: "Low", done: true },
];

const prioColor: Record<string, string> = { High: "bg-red-500/10 text-red-600", Medium: "bg-yellow-500/10 text-yellow-600", Low: "bg-muted text-muted-foreground" };

const FollowUps = () => (
  <DashboardLayout title="Follow-Ups" subtitle="Track pending follow-ups">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Pending", v: "5", i: Clock }, { l: "Due Today", v: "2", i: Phone }, { l: "Overdue", v: "0", i: Clock }, { l: "Completed", v: "1", i: CheckCircle }].map(s => (
          <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center"><s.i className="h-5 w-5 text-primary" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-xl font-bold font-display">{s.v}</p></div></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Follow-Up Tasks</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead className="w-8"></TableHead><TableHead>Lead</TableHead><TableHead>Type</TableHead><TableHead>Due</TableHead><TableHead>Reason</TableHead><TableHead>Priority</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {followUps.map((f, i) => (
                <TableRow key={i} className={f.done ? "opacity-50" : ""}>
                  <TableCell><Checkbox checked={f.done} /></TableCell>
                  <TableCell className="font-medium">{f.lead}</TableCell>
                  <TableCell><Badge variant="secondary" className="text-xs">{f.type}</Badge></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{f.due}</TableCell>
                  <TableCell className="text-muted-foreground text-sm max-w-xs truncate">{f.reason}</TableCell>
                  <TableCell><Badge variant="secondary" className={prioColor[f.priority]}>{f.priority}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default FollowUps;
