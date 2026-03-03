import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Shield, Lock } from "lucide-react";

const roles = [
  { name: "Admin", users: 1, desc: "Full access to all features and settings" },
  { name: "Moderator", users: 1, desc: "Can manage leads, calls, and view reports" },
  { name: "User", users: 4, desc: "Can manage own leads and make calls" },
];

const permissions = [
  { perm: "View all leads", admin: true, mod: true, user: false },
  { perm: "Create leads", admin: true, mod: true, user: true },
  { perm: "Delete leads", admin: true, mod: false, user: false },
  { perm: "View all calls", admin: true, mod: true, user: false },
  { perm: "Manage campaigns", admin: true, mod: true, user: false },
  { perm: "View reports", admin: true, mod: true, user: false },
  { perm: "Manage team", admin: true, mod: false, user: false },
  { perm: "System settings", admin: true, mod: false, user: false },
  { perm: "Manage scripts", admin: true, mod: false, user: false },
  { perm: "Billing access", admin: true, mod: false, user: false },
];

const RolesPermissions = () => (
  <DashboardLayout title="Roles & Permissions" subtitle="Access control management">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {roles.map(r => (
          <Card key={r.name}>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center gap-2"><Shield className="h-4 w-4 text-primary" /><p className="font-medium">{r.name}</p><Badge variant="secondary" className="text-xs">{r.users} users</Badge></div>
              <p className="text-xs text-muted-foreground">{r.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Permission Matrix</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Permission</TableHead><TableHead className="text-center">Admin</TableHead><TableHead className="text-center">Moderator</TableHead><TableHead className="text-center">User</TableHead></TableRow></TableHeader>
            <TableBody>
              {permissions.map(p => (
                <TableRow key={p.perm}>
                  <TableCell className="font-medium text-sm">{p.perm}</TableCell>
                  <TableCell className="text-center"><Checkbox checked={p.admin} disabled /></TableCell>
                  <TableCell className="text-center"><Checkbox checked={p.mod} /></TableCell>
                  <TableCell className="text-center"><Checkbox checked={p.user} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default RolesPermissions;
