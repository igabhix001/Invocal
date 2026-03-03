import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search, Trash2, Ban, Upload } from "lucide-react";

const dncNumbers = [
  { phone: "+1 555-0301", name: "James Wilson", reason: "Requested removal", addedBy: "Auto", date: "Today" },
  { phone: "+1 555-0302", name: "Mary Taylor", reason: "Legal complaint", addedBy: "Admin", date: "Yesterday" },
  { phone: "+1 555-0303", name: "Robert Anderson", reason: "Requested removal", addedBy: "Auto", date: "Mar 1" },
  { phone: "+1 555-0304", name: "Unknown", reason: "Wrong number (3x)", addedBy: "System", date: "Feb 28" },
  { phone: "+1 555-0305", name: "Patricia Thomas", reason: "Federal DNC registry", addedBy: "Import", date: "Feb 15" },
  { phone: "+1 555-0306", name: "Unknown", reason: "Carrier block", addedBy: "System", date: "Feb 10" },
];

const DncList = () => (
  <DashboardLayout title="DNC List" subtitle="Do Not Call registry" actions={<div className="flex gap-2"><Button size="sm" variant="outline"><Upload className="h-4 w-4 mr-1" />Import</Button><Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Number</Button></div>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[{ l: "Total Blocked", v: "1,247" }, { l: "Added This Month", v: "23" }, { l: "Auto-blocked", v: "412" }].map(s => (
          <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-destructive/10 flex items-center justify-center"><Ban className="h-5 w-5 text-destructive" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-xl font-bold font-display">{s.v}</p></div></CardContent></Card>
        ))}
      </div>
      <div className="relative w-full max-w-sm"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search DNC list..." className="pl-8 h-9" /></div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Phone</TableHead><TableHead>Name</TableHead><TableHead>Reason</TableHead><TableHead>Added By</TableHead><TableHead>Date</TableHead><TableHead></TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {dncNumbers.map(d => (
                <TableRow key={d.phone}>
                  <TableCell className="font-medium font-mono">{d.phone}</TableCell>
                  <TableCell>{d.name}</TableCell>
                  <TableCell className="text-muted-foreground">{d.reason}</TableCell>
                  <TableCell className="text-muted-foreground">{d.addedBy}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">{d.date}</TableCell>
                  <TableCell><Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default DncList;
