import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserPlus, Mail, Clock, CheckCircle, XCircle, Trash2, ShieldCheck, Ban, Lock } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useAdmin } from "@/hooks/useAdmin";
import { useSubAccount } from "@/hooks/useSubAccount";
import { format } from "date-fns";
import { toast } from "sonner";

const roleColor: Record<string, string> = {
  admin: "bg-red-500/10 text-red-600 border-red-500/20",
  agency_owner: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  operator: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  user: "bg-primary/10 text-primary border-primary/20",
};

const TeamMembers = () => {
  const { user } = useAuth();
  const { isAdmin } = useAdmin();
  const { agency, activeSubAccountId } = useSubAccount();
  const queryClient = useQueryClient();
  
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("operator");
  const [inviteAgencyId, setInviteAgencyId] = useState("");

  const { data: agenciesList = [] } = useQuery({
    queryKey: ["team-agencies", isAdmin],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase.from("agencies").select("id, name").order("name");
      return data || [];
    },
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["team-profiles"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*");
      return data || [];
    },
  });

  const { data: roles = [] } = useQuery({
    queryKey: ["team-roles"],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("*");
      return data || [];
    },
  });

  const { data: invitations = [] } = useQuery({
    queryKey: ["team-invitations"],
    queryFn: async () => {
      const { data } = await supabase
        .from("team_invitations")
        .select("*")
        .order("created_at", { ascending: false });
      return (data as any[]) || [];
    },
  });

  const sendInvite = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not authenticated");
      const targetAgencyId = inviteAgencyId || agency?.id || null;
      const { data, error } = await supabase.functions.invoke("create-invitation", {
        body: {
          email: inviteEmail.trim(),
          role: inviteRole,
          agency_id: targetAgencyId,
          sub_account_id: inviteRole === "operator" ? (activeSubAccountId || null) : null,
          host_domain: window.location.origin,
        },
      });

      if (error || data?.error) throw new Error(data?.error || error?.message || "Failed to dispatch invitation");
      return data;
    },
    onSuccess: () => {
      toast.success(`Single-use secure invite dispatched to ${inviteEmail}`);
      setInviteEmail("");
      setInviteRole("operator");
      setInviteAgencyId("");
      setInviteOpen(false);
      queryClient.invalidateQueries({ queryKey: ["team-invitations"] });
    },
    onError: (e: any) => toast.error(e?.message || "Failed to dispatch invitation link"),
  });

  const revokeInvite = useMutation({
    mutationFn: async (inviteId: string) => {
      if (!user) return;
      const { data, error } = await supabase.rpc("revoke_secure_invitation", {
        p_invite_id: inviteId,
        p_revoker_id: user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Invitation link revoked immediately.");
      queryClient.invalidateQueries({ queryKey: ["team-invitations"] });
    },
    onError: (e: any) => toast.error(e?.message || "Failed to revoke invitation"),
  });

  const members = (profiles || []).map((p) => {
    const userRole = (roles || []).find((r) => r.user_id === p.id);
    return { ...p, role: userRole?.role || "user" };
  });

  return (
    <DashboardLayout title="Team Members & Invitations" subtitle="Cryptographically secure single-use invitation management">
      <div className="p-4 sm:p-6 space-y-6">

        {/* Security Banner */}
        <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-sm text-foreground">Cryptographically Hashed Single-Use Invites</p>
            <p className="text-muted-foreground">
              Invitations generate a 32-byte cryptographic token. Only the SHA-256 hash is saved in DB. Plaintext passwords never pass through admin hands, and recipient sets their password upon redemption (72h expiration).
            </p>
          </div>
        </div>

        <Tabs defaultValue="members" className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <TabsList>
              <TabsTrigger value="members">Active Members ({members.length})</TabsTrigger>
              <TabsTrigger value="invitations">Pending Invitations ({invitations.filter((i) => i.status === "pending").length})</TabsTrigger>
            </TabsList>

            <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5">
                  <UserPlus className="h-4 w-4" /> Issue Secure Invitation
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Issue Cryptographic Single-Use Invitation</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 py-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Invited Email Address *</Label>
                    <Input
                      type="email"
                      placeholder="operator@company.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="text-xs h-9"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Assigned Workspace Role *</Label>
                    <Select value={inviteRole} onValueChange={setInviteRole}>
                      <SelectTrigger className="text-xs h-9">
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="operator" className="text-xs">Operator (Sub-Account Staff)</SelectItem>
                        {isAdmin && <SelectItem value="agency_owner" className="text-xs">Agency Owner</SelectItem>}
                        {isAdmin && <SelectItem value="super_admin" className="text-xs">Super Admin</SelectItem>}
                      </SelectContent>
                    </Select>
                  </div>
                  {isAdmin && (inviteRole === "agency_owner" || inviteRole === "operator") && (
                    <div className="space-y-1">
                      <Label className="text-xs">Target Agency {inviteRole === "agency_owner" ? "*" : "(Optional)"}</Label>
                      <Select value={inviteAgencyId} onValueChange={setInviteAgencyId}>
                        <SelectTrigger className="text-xs h-9">
                          <SelectValue placeholder="Select agency" />
                        </SelectTrigger>
                        <SelectContent>
                          {agenciesList.map((ag) => (
                            <SelectItem key={ag.id} value={ag.id} className="text-xs">{ag.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" size="sm" onClick={() => setInviteOpen(false)}>Cancel</Button>
                  <Button
                    size="sm"
                    onClick={() => sendInvite.mutate()}
                    disabled={!inviteEmail || (inviteRole === "agency_owner" && !inviteAgencyId && !agency?.id) || sendInvite.isPending}
                  >
                    {sendInvite.isPending ? "Generating Token..." : "Dispatch Invite Email"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Members Tab */}
          <TabsContent value="members">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User / Email</TableHead>
                      <TableHead>Assigned Role</TableHead>
                      <TableHead>Joined</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {members.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium text-xs">
                          <div>{m.full_name || "Team Member"}</div>
                          <div className="text-muted-foreground font-mono text-[11px]">{m.email}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`text-[10px] ${roleColor[m.role] || ""}`}>
                            {m.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {m.created_at ? format(new Date(m.created_at), "MMM d, yyyy") : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Invitations Tab */}
          <TabsContent value="invitations">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invited Email</TableHead>
                      <TableHead>Scope Role</TableHead>
                      <TableHead>Expires</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invitations.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground text-xs">
                          No pending invitations. Click "Issue Secure Invitation" to invite team members.
                        </TableCell>
                      </TableRow>
                    ) : (
                      invitations.map((inv) => (
                        <TableRow key={inv.id}>
                          <TableCell className="text-xs font-mono font-medium">{inv.email}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px]">{inv.role}</Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {inv.expires_at ? format(new Date(inv.expires_at), "MMM d, HH:mm") : "72 Hours"}
                          </TableCell>
                          <TableCell>
                            {inv.status === "pending" && <Badge className="bg-amber-500 text-white gap-1"><Clock className="h-3 w-3" /> Pending</Badge>}
                            {inv.status === "used" && <Badge className="bg-emerald-500 text-white gap-1"><CheckCircle className="h-3 w-3" /> Used</Badge>}
                            {inv.status === "revoked" && <Badge variant="destructive" className="gap-1"><Ban className="h-3 w-3" /> Revoked</Badge>}
                            {inv.status === "expired" && <Badge variant="outline" className="text-rose-500 border-rose-500 gap-1"><XCircle className="h-3 w-3" /> Expired</Badge>}
                          </TableCell>
                          <TableCell className="text-right">
                            {inv.status === "pending" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs text-destructive hover:text-destructive/80"
                                onClick={() => revokeInvite.mutate(inv.id)}
                              >
                                Revoke
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default TeamMembers;
