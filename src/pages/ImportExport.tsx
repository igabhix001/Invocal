import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Upload, Download, FileText } from "lucide-react";

const history = [
  { type: "Import", file: "q1_leads.csv", records: 450, status: "Completed", date: "Today, 10:30 AM", user: "You" },
  { type: "Export", file: "all_contacts.csv", records: 3247, status: "Completed", date: "Yesterday, 3:15 PM", user: "You" },
  { type: "Import", file: "webinar_attendees.csv", records: 180, status: "Completed", date: "Mar 1, 9:00 AM", user: "Alex M." },
  { type: "Import", file: "trade_show.csv", records: 95, status: "Failed", date: "Feb 28, 2:30 PM", user: "You" },
  { type: "Export", file: "hot_leads.csv", records: 128, status: "Completed", date: "Feb 27, 4:00 PM", user: "You" },
];

const ImportExport = () => (
  <DashboardLayout title="Import / Export" subtitle="Bulk data management">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-dashed border-2 hover:border-primary/50 transition-colors cursor-pointer">
          <CardContent className="p-8 flex flex-col items-center justify-center text-center space-y-3">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center"><Upload className="h-6 w-6 text-primary" /></div>
            <div><p className="font-medium">Import Data</p><p className="text-xs text-muted-foreground">Upload CSV, Excel, or JSON files</p></div>
            <Button size="sm">Choose File</Button>
          </CardContent>
        </Card>
        <Card className="border-dashed border-2 hover:border-primary/50 transition-colors cursor-pointer">
          <CardContent className="p-8 flex flex-col items-center justify-center text-center space-y-3">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center"><Download className="h-6 w-6 text-primary" /></div>
            <div><p className="font-medium">Export Data</p><p className="text-xs text-muted-foreground">Download leads, contacts, or call data</p></div>
            <Button size="sm" variant="outline">Export</Button>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">History</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Type</TableHead><TableHead>File</TableHead><TableHead>Records</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead><TableHead>User</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {history.map((h, i) => (
                <TableRow key={i}>
                  <TableCell><Badge variant="secondary" className={h.type === "Import" ? "bg-green-500/10 text-green-600" : "bg-blue-500/10 text-blue-600"}>{h.type}</Badge></TableCell>
                  <TableCell className="font-medium flex items-center gap-1.5"><FileText className="h-3.5 w-3.5 text-muted-foreground" />{h.file}</TableCell>
                  <TableCell>{h.records.toLocaleString()}</TableCell>
                  <TableCell><Badge variant="secondary" className={h.status === "Completed" ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"}>{h.status}</Badge></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{h.date}</TableCell>
                  <TableCell className="text-muted-foreground">{h.user}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default ImportExport;
