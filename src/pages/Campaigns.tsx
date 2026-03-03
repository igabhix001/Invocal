import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Play, Pause } from "lucide-react";

const campaigns = [
  { name: "Q1 Sales Outreach", status: "Active", leads: 450, called: 312, converted: 48, progress: 69 },
  { name: "Product Launch 2025", status: "Active", leads: 280, called: 145, converted: 22, progress: 52 },
  { name: "Re-engagement", status: "Paused", leads: 620, called: 380, converted: 31, progress: 61 },
  { name: "Enterprise Tier", status: "Active", leads: 95, called: 72, converted: 18, progress: 76 },
  { name: "Free Trial Follow-up", status: "Completed", leads: 340, called: 340, converted: 67, progress: 100 },
  { name: "Webinar Attendees", status: "Draft", leads: 150, called: 0, converted: 0, progress: 0 },
];

const statusColor: Record<string, string> = {
  Active: "bg-green-500/10 text-green-600", Paused: "bg-yellow-500/10 text-yellow-600",
  Completed: "bg-primary/10 text-primary", Draft: "bg-muted text-muted-foreground",
};

const Campaigns = () => (
  <DashboardLayout title="Campaigns" subtitle="Manage calling campaigns" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Campaign</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Total Campaigns", v: "6" }, { l: "Active", v: "3" }, { l: "Total Leads", v: "1,935" }, { l: "Overall Conversion", v: "9.6%" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">All Campaigns</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Campaign</TableHead><TableHead>Status</TableHead><TableHead>Leads</TableHead><TableHead>Called</TableHead><TableHead>Converted</TableHead><TableHead>Progress</TableHead><TableHead></TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {campaigns.map(c => (
                <TableRow key={c.name}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell><Badge variant="secondary" className={statusColor[c.status]}>{c.status}</Badge></TableCell>
                  <TableCell>{c.leads}</TableCell><TableCell>{c.called}</TableCell><TableCell>{c.converted}</TableCell>
                  <TableCell><div className="flex items-center gap-2"><Progress value={c.progress} className="w-20 h-2" /><span className="text-xs text-muted-foreground">{c.progress}%</span></div></TableCell>
                  <TableCell><Button variant="ghost" size="icon" className="h-8 w-8">{c.status === "Active" ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default Campaigns;
