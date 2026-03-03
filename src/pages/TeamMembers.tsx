import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, MoreVertical, UserPlus, Shield } from "lucide-react";

const members = [
  { name: "Alex Morgan", email: "alex@company.com", role: "Admin", status: "Active", calls: 245, joined: "Jan 1, 2025" },
  { name: "Jordan Lee", email: "jordan@company.com", role: "User", status: "Active", calls: 220, joined: "Jan 15, 2025" },
  { name: "Sam Chen", email: "sam@company.com", role: "User", status: "Active", calls: 198, joined: "Feb 1, 2025" },
  { name: "Taylor Kim", email: "taylor@company.com", role: "Moderator", status: "Active", calls: 185, joined: "Feb 10, 2025" },
  { name: "Casey Davis", email: "casey@company.com", role: "User", status: "Inactive", calls: 0, joined: "Feb 20, 2025" },
  { name: "Riley Brown", email: "riley@company.com", role: "User", status: "Invited", calls: 0, joined: "Mar 1, 2026" },
];

const roleColor: Record<string, string> = { Admin: "bg-red-500/10 text-red-600", Moderator: "bg-purple-500/10 text-purple-600", User: "bg-primary/10 text-primary" };
const statusColor: Record<string, string> = { Active: "bg-green-500/10 text-green-600", Inactive: "bg-muted text-muted-foreground", Invited: "bg-yellow-500/10 text-yellow-600" };

const TeamMembers = () => (
  <DashboardLayout title="Team Members" subtitle="Manage your team" actions={<Button size="sm"><UserPlus className="h-4 w-4 mr-1" />Invite Member</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Total Members", v: "6" }, { l: "Active", v: "4" }, { l: "Pending Invites", v: "1" }, { l: "Admins", v: "1" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead>Calls</TableHead><TableHead>Joined</TableHead><TableHead></TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {members.map(m => (
                <TableRow key={m.email}>
                  <TableCell className="font-medium flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">{m.name.split(" ").map(n => n[0]).join("")}</div>{m.name}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{m.email}</TableCell>
                  <TableCell><Badge variant="secondary" className={roleColor[m.role]}>{m.role}</Badge></TableCell>
                  <TableCell><Badge variant="secondary" className={statusColor[m.status]}>{m.status}</Badge></TableCell>
                  <TableCell>{m.calls}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">{m.joined}</TableCell>
                  <TableCell><Button variant="ghost" size="icon" className="h-7 w-7"><MoreVertical className="h-4 w-4" /></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default TeamMembers;
