import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, Plus, Mail, Phone } from "lucide-react";

const contacts = [
  { name: "John Smith", email: "john@example.com", phone: "+1 555-0201", company: "Acme Corp", tags: ["VIP", "Enterprise"], lastContact: "Today" },
  { name: "Sarah Connor", email: "sarah@skynet.com", phone: "+1 555-0202", company: "Skynet Inc", tags: ["Lead"], lastContact: "Yesterday" },
  { name: "Mike Johnson", email: "mike@startup.io", phone: "+1 555-0203", company: "StartupIO", tags: ["Hot Lead"], lastContact: "Mar 1" },
  { name: "Lisa Wang", email: "lisa@tech.co", phone: "+1 555-0204", company: "TechCo", tags: ["SMB"], lastContact: "Feb 28" },
  { name: "Tom Brown", email: "tom@global.com", phone: "+1 555-0205", company: "GlobalCorp", tags: ["Enterprise", "Decision Maker"], lastContact: "Feb 27" },
  { name: "Amy Davis", email: "amy@design.co", phone: "+1 555-0206", company: "DesignCo", tags: ["SMB"], lastContact: "Feb 26" },
];

const Contacts = () => (
  <DashboardLayout title="Contacts" subtitle="Manage your contact database" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Contact</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Total Contacts", v: "3,247" }, { l: "Companies", v: "892" }, { l: "With Email", v: "2,910" }, { l: "With Phone", v: "3,105" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="relative w-full max-w-sm"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search contacts..." className="pl-8 h-9" /></div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Phone</TableHead><TableHead>Company</TableHead><TableHead>Tags</TableHead><TableHead>Last Contact</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {contacts.map(c => (
                <TableRow key={c.email}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3" />{c.email}</TableCell>
                  <TableCell className="text-muted-foreground">{c.phone}</TableCell>
                  <TableCell>{c.company}</TableCell>
                  <TableCell><div className="flex gap-1 flex-wrap">{c.tags.map(t => <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>)}</div></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{c.lastContact}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default Contacts;
