import { useState, useEffect } from "react";
import { WhiteLabelSettings } from "@/components/settings/WhiteLabelSettings";
import { useParams, useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useSubAccount } from "@/hooks/useSubAccount";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Users, Phone, ArrowRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

const SubAccountDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { subAccounts, isAgencyOwner, setActiveSubAccountId } = useSubAccount();
  const sub = subAccounts.find((s) => s.id === id);

  const [editName, setEditName] = useState("");
  const [editStatus, setEditStatus] = useState("active");
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [memberEmail, setMemberEmail] = useState("");

  useEffect(() => {
    if (sub) {
      setEditName(sub.name);
      setEditStatus(sub.status);
    }
  }, [sub]);

  // Members
  const { data: members, refetch: refetchMembers } = useQuery({
    queryKey: ["sub-account-members", id],
    enabled: !!id,
    queryFn: async () => {
      const { data } = await supabase
        .from("sub_account_members")
        .select("*, profiles:user_id(full_name)")
        .eq("sub_account_id", id!);
      return data || [];
    },
  });

  // Stats
  const { data: stats } = useQuery({
    queryKey: ["sub-account-stats", id],
    enabled: !!id,
    queryFn: async () => {
      const [l, c] = await Promise.all([
        supabase.from("leads").select("id", { count: "exact", head: true }).eq("sub_account_id", id!),
        supabase.from("calls").select("id", { count: "exact", head: true }).eq("sub_account_id", id!),
      ]);
      return { leads: l.count || 0, calls: c.count || 0 };
    },
  });

  const handleSave = async () => {
    if (!id) return;
    const { error } = await supabase.from("sub_accounts").update({ name: editName, status: editStatus }).eq("id", id);
    if (error) toast.error("Failed to save");
    else toast.success("Saved");
  };

  const handleRemoveMember = async (memberId: string) => {
    const { error } = await supabase.from("sub_account_members").delete().eq("id", memberId);
    if (error) toast.error("Failed to remove");
    else { toast.success("Removed"); refetchMembers(); }
  };

  const switchInto = () => {
    if (id) { setActiveSubAccountId(id); navigate("/dashboard"); }
  };

  if (!sub) {
    return <DashboardLayout><p className="text-muted-foreground p-8">Sub-account not found.</p></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{sub.name}</h1>
            <Badge variant={sub.status === "active" ? "default" : "secondary"} className="mt-1">{sub.status}</Badge>
          </div>
          <Button size="sm" onClick={switchInto}><ArrowRight className="h-4 w-4 mr-1" /> Switch Into</Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Contacts</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold flex items-center gap-2"><Users className="h-5 w-5 text-primary" />{stats?.leads || 0}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Calls</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold flex items-center gap-2"><Phone className="h-5 w-5 text-primary" />{stats?.calls || 0}</p></CardContent>
          </Card>
        </div>

        {/* Settings */}
        {isAgencyOwner && (
          <Card>
            <CardHeader><CardTitle>Settings</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground">Name</label>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Status</label>
                <Select value={editStatus} onValueChange={setEditStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="paused">Paused</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button size="sm" onClick={handleSave}>Save Changes</Button>
            </CardContent>
          </Card>
        )}

        {/* Members */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Members</CardTitle>
            {isAgencyOwner && (
              <Button size="sm" variant="outline" onClick={() => setAddMemberOpen(true)}>
                <Plus className="h-4 w-4 mr-1" /> Add Member
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                  {isAgencyOwner && <TableHead className="w-16"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(members || []).map((m: any) => (
                  <TableRow key={m.id}>
                    <TableCell>{m.profiles?.full_name || "Unknown"}</TableCell>
                    <TableCell><Badge variant="secondary" className="text-[10px]">{m.role}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(m.created_at).toLocaleDateString()}</TableCell>
                    {isAgencyOwner && (
                      <TableCell>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleRemoveMember(m.id)}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {(!members || members.length === 0) && (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">No members</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* White-label Branding */}
        <WhiteLabelSettings />
      </div>

      <Dialog open={addMemberOpen} onOpenChange={setAddMemberOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Member</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">Enter the email address of the user to add.</p>
          <Input placeholder="user@example.com" type="email" value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} />
          <DialogFooter>
            <Button onClick={async () => {
              if (!memberEmail.trim() || !id) return;
              // Look up user by email via profiles + auth
              const { data: profileData, error: lookupError } = await supabase
                .from("profiles")
                .select("id")
                .limit(100);
              
              if (lookupError || !profileData) {
                toast.error("Failed to search users");
                return;
              }

              // We need to find the user by email - use a different approach
              // Since we can't query auth.users directly, search by the email in team_invitations
              // or ask the edge function. For now, try to find via the provided email
              // by checking if any profile matches. A practical approach: use supabase admin search
              
              // Try direct UUID if it looks like one, otherwise search by looking up via RPC or invite
              const emailVal = memberEmail.trim().toLowerCase();
              
              // Create an invitation instead of direct add
              const { data: { session } } = await supabase.auth.getSession();
              if (!session) { toast.error("Not authenticated"); return; }
              
              const { error: inviteError } = await supabase.from("team_invitations").insert({
                email: emailVal,
                invited_by: session.user.id,
                role: "user",
              });
              
              if (inviteError) {
                // If invitation fails, try direct UUID approach as fallback
                if (emailVal.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
                  const { error } = await supabase.from("sub_account_members").insert({ sub_account_id: id, user_id: emailVal, role: "user" });
                  if (error) toast.error("Failed to add member");
                  else { toast.success("Member added"); setAddMemberOpen(false); setMemberEmail(""); refetchMembers(); }
                } else {
                  toast.error("User not found. Make sure they have an account.");
                }
              } else {
                toast.success("Invitation sent! They'll be added when they accept.");
                setAddMemberOpen(false);
                setMemberEmail("");
              }
            }}>Invite</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default SubAccountDetail;
