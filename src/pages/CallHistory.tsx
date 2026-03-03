import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Play } from "lucide-react";

const calls = [
  { lead: "John Smith", phone: "+1 555-0201", date: "Today, 2:15 PM", duration: "4:32", outcome: "Interested", sentiment: 85 },
  { lead: "Sarah Connor", phone: "+1 555-0202", date: "Today, 1:45 PM", duration: "2:18", outcome: "No Answer", sentiment: null },
  { lead: "Mike Johnson", phone: "+1 555-0203", date: "Today, 11:30 AM", duration: "6:05", outcome: "Callback", sentiment: 62 },
  { lead: "Lisa Wang", phone: "+1 555-0204", date: "Today, 10:20 AM", duration: "3:47", outcome: "Not Interested", sentiment: 28 },
  { lead: "Tom Brown", phone: "+1 555-0205", date: "Yesterday, 4:50 PM", duration: "5:12", outcome: "Interested", sentiment: 91 },
  { lead: "Amy Davis", phone: "+1 555-0206", date: "Yesterday, 3:30 PM", duration: "1:05", outcome: "Wrong Number", sentiment: null },
  { lead: "Chris Lee", phone: "+1 555-0207", date: "Yesterday, 2:10 PM", duration: "7:20", outcome: "Converted", sentiment: 95 },
  { lead: "Diana Martinez", phone: "+1 555-0208", date: "Yesterday, 1:00 PM", duration: "4:15", outcome: "Callback", sentiment: 70 },
];

const outcomeColor: Record<string, string> = {
  Interested: "bg-green-500/10 text-green-600", "Not Interested": "bg-red-500/10 text-red-600",
  Callback: "bg-yellow-500/10 text-yellow-600", "No Answer": "bg-muted text-muted-foreground",
  "Wrong Number": "bg-red-500/10 text-red-600", Converted: "bg-primary/10 text-primary",
};

const CallHistory = () => (
  <DashboardLayout title="Call History" subtitle="Browse all past calls">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Total Calls", v: "2,847" }, { l: "Today", v: "42" }, { l: "Avg Duration", v: "3:52" }, { l: "Answer Rate", v: "68%" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Call Log</CardTitle>
          <div className="relative w-64"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search calls..." className="pl-8 h-9" /></div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Lead</TableHead><TableHead>Phone</TableHead><TableHead>Date</TableHead><TableHead>Duration</TableHead><TableHead>Outcome</TableHead><TableHead>Sentiment</TableHead><TableHead></TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {calls.map((c, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{c.lead}</TableCell>
                  <TableCell className="text-muted-foreground">{c.phone}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">{c.date}</TableCell>
                  <TableCell>{c.duration}</TableCell>
                  <TableCell><Badge variant="secondary" className={outcomeColor[c.outcome] || ""}>{c.outcome}</Badge></TableCell>
                  <TableCell>{c.sentiment !== null ? <span className={c.sentiment >= 70 ? "text-green-600" : c.sentiment >= 50 ? "text-yellow-600" : "text-red-500"}>{c.sentiment}%</span> : "—"}</TableCell>
                  <TableCell><Button variant="ghost" size="icon" className="h-7 w-7"><Play className="h-3.5 w-3.5" /></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default CallHistory;
