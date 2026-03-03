import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Play, SkipForward, Trash2 } from "lucide-react";

const queue = [
  { name: "Alice Chen", phone: "+1 555-0101", campaign: "Q1 Sales", priority: "High", attempts: 0, scheduled: "Now" },
  { name: "Bob Martinez", phone: "+1 555-0102", campaign: "Q1 Sales", priority: "High", attempts: 1, scheduled: "Now" },
  { name: "Carol Davis", phone: "+1 555-0103", campaign: "Enterprise", priority: "Medium", attempts: 0, scheduled: "2:30 PM" },
  { name: "Dan Wilson", phone: "+1 555-0104", campaign: "Re-engagement", priority: "Low", attempts: 2, scheduled: "3:00 PM" },
  { name: "Eve Johnson", phone: "+1 555-0105", campaign: "Product Launch", priority: "Medium", attempts: 0, scheduled: "3:15 PM" },
  { name: "Frank Lee", phone: "+1 555-0106", campaign: "Q1 Sales", priority: "High", attempts: 0, scheduled: "3:30 PM" },
  { name: "Grace Kim", phone: "+1 555-0107", campaign: "Enterprise", priority: "High", attempts: 1, scheduled: "3:45 PM" },
  { name: "Hank Brown", phone: "+1 555-0108", campaign: "Product Launch", priority: "Low", attempts: 0, scheduled: "4:00 PM" },
];

const prioColor: Record<string, string> = { High: "bg-red-500/10 text-red-600", Medium: "bg-yellow-500/10 text-yellow-600", Low: "bg-muted text-muted-foreground" };

const CallQueue = () => (
  <DashboardLayout title="Call Queue" subtitle="Leads queued for calling" actions={<Button size="sm"><Play className="h-4 w-4 mr-1" />Start Dialing</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "In Queue", v: "8" }, { l: "High Priority", v: "4" }, { l: "Scheduled Today", v: "8" }, { l: "Avg Wait", v: "12 min" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Queue</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Campaign</TableHead><TableHead>Priority</TableHead><TableHead>Attempts</TableHead><TableHead>Scheduled</TableHead><TableHead></TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {queue.map(q => (
                <TableRow key={q.phone}>
                  <TableCell className="font-medium">{q.name}</TableCell>
                  <TableCell className="text-muted-foreground">{q.phone}</TableCell>
                  <TableCell>{q.campaign}</TableCell>
                  <TableCell><Badge variant="secondary" className={prioColor[q.priority]}>{q.priority}</Badge></TableCell>
                  <TableCell>{q.attempts}</TableCell>
                  <TableCell>{q.scheduled}</TableCell>
                  <TableCell className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7"><SkipForward className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default CallQueue;
