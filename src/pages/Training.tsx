import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Upload, GraduationCap, CheckCircle, Clock, AlertTriangle } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const accuracy = [
  { week: "W1", score: 72 }, { week: "W2", score: 75 }, { week: "W3", score: 79 },
  { week: "W4", score: 82 }, { week: "W5", score: 85 }, { week: "W6", score: 88 },
];

const datasets = [
  { name: "Sales Call Transcripts", samples: 2450, status: "Processed", accuracy: "92%", date: "Mar 1" },
  { name: "Objection Handling", samples: 580, status: "Processed", accuracy: "87%", date: "Feb 28" },
  { name: "Industry-Specific Terms", samples: 320, status: "Processing", accuracy: "—", date: "Today" },
  { name: "Customer Feedback", samples: 890, status: "Processed", accuracy: "90%", date: "Feb 25" },
  { name: "Competitor Mentions", samples: 150, status: "Queued", accuracy: "—", date: "Today" },
];

const statusIcon: Record<string, any> = { Processed: CheckCircle, Processing: Clock, Queued: AlertTriangle };
const statusColor: Record<string, string> = { Processed: "bg-green-500/10 text-green-600", Processing: "bg-yellow-500/10 text-yellow-600", Queued: "bg-muted text-muted-foreground" };

const Training = () => (
  <DashboardLayout title="Training" subtitle="Train and fine-tune AI agents" actions={<Button size="sm"><Upload className="h-4 w-4 mr-1" />Upload Data</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Datasets", v: "5" }, { l: "Total Samples", v: "4,390" }, { l: "Model Accuracy", v: "88%" }, { l: "Last Trained", v: "2h ago" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Accuracy Over Time</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={accuracy}><XAxis dataKey="week" tick={{ fontSize: 12 }} /><YAxis domain={[60, 100]} tick={{ fontSize: 12 }} /><Tooltip /><Line type="monotone" dataKey="score" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} /></LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Training Datasets</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Dataset</TableHead><TableHead>Samples</TableHead><TableHead>Status</TableHead><TableHead>Accuracy</TableHead></TableRow></TableHeader>
              <TableBody>
                {datasets.map(d => (
                  <TableRow key={d.name}>
                    <TableCell className="font-medium text-sm">{d.name}</TableCell>
                    <TableCell>{d.samples}</TableCell>
                    <TableCell><Badge variant="secondary" className={`text-xs ${statusColor[d.status]}`}>{d.status}</Badge></TableCell>
                    <TableCell>{d.accuracy}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  </DashboardLayout>
);

export default Training;
