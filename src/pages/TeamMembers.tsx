import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserPlus, MoreVertical } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

const roleColor: Record<string, string> = { admin: "bg-red-500/10 text-red-600", moderator: "bg-purple-500/10 text-purple-600", user: "bg-primary/10 text-primary" };

const TeamMembers = () => {
  const { data: profiles } = useQuery({ queryKey: ["team-profiles"], queryFn: async () => { const { data } = await supabase.from("profiles").select("*"); return data || []; } });
  const { data: roles } = useQuery({ queryKey: ["team-roles"], queryFn: async () => { const { data } = await supabase.from("user_roles").select("*"); return data || []; } });

  const members = (profiles || []).map(p => {
    const userRole = (roles || []).find(r => r.user_id === p.id);
    return { ...p, role: userRole?.role || "user" };
  });

  const admins = members.filter(m => m.role === "admin").length;

  return (
    <DashboardLayout title="Team Members" subtitle="Manage your team" actions={<Button size="sm"><UserPlus className="h-4 w-4 mr-1" />Invite Member</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Total Members", v: String(members.length) }, { l: "Admins", v: String(admins) }, { l: "Users", v: String(members.filter(m => m.role === "user").length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardContent className="p-0">
            {members.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Role</TableHead><TableHead>Joined</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {members.map(m => (
                    <TableRow key={m.id}>
                      <TableCell className="font-medium flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">{(m.full_name || "U").split(" ").map((n: string) => n[0]).join("")}</div>
                        {m.full_name || "Unknown"}
                      </TableCell>
                      <TableCell><Badge variant="secondary" className={roleColor[m.role]}>{m.role}</Badge></TableCell>
                      <TableCell className="text-muted-foreground text-xs">{format(new Date(m.created_at), "MMM d, yyyy")}</TableCell>
                      <TableCell><Button variant="ghost" size="icon" className="h-7 w-7"><MoreVertical className="h-4 w-4" /></Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No team members</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default TeamMembers;
