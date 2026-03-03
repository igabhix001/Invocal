import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Play, Trash2, Voicemail } from "lucide-react";

const drops = [
  { name: "Intro Message", duration: "0:28", uses: 342, lastUsed: "Today", status: "Active" },
  { name: "Follow-up Reminder", duration: "0:35", uses: 189, lastUsed: "Yesterday", status: "Active" },
  { name: "Special Offer", duration: "0:42", uses: 95, lastUsed: "Mar 1", status: "Active" },
  { name: "Appointment Confirm", duration: "0:22", uses: 67, lastUsed: "Feb 28", status: "Inactive" },
  { name: "Thank You", duration: "0:18", uses: 210, lastUsed: "Today", status: "Active" },
];

const VoicemailDrops = () => (
  <DashboardLayout title="Voicemail Drops" subtitle="Pre-recorded voicemail messages" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />Record New</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[{ l: "Total Drops", v: "5" }, { l: "Times Used", v: "903" }, { l: "Drop Rate", v: "32%" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Voicemail Templates</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Name</TableHead><TableHead>Duration</TableHead><TableHead>Uses</TableHead><TableHead>Last Used</TableHead><TableHead>Status</TableHead><TableHead></TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {drops.map(d => (
                <TableRow key={d.name}>
                  <TableCell className="font-medium flex items-center gap-2"><Voicemail className="h-4 w-4 text-muted-foreground" />{d.name}</TableCell>
                  <TableCell>{d.duration}</TableCell><TableCell>{d.uses}</TableCell><TableCell className="text-muted-foreground">{d.lastUsed}</TableCell>
                  <TableCell><Badge variant="secondary" className={d.status === "Active" ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"}>{d.status}</Badge></TableCell>
                  <TableCell className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7"><Play className="h-3.5 w-3.5" /></Button>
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

export default VoicemailDrops;
