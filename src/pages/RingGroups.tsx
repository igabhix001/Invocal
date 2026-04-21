import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2, Users, Settings, Phone } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useOrgId } from "@/hooks/useOrgId";
import { toast } from "sonner";

const STRATEGIES = [
  { value: "simultaneous", label: "Simultaneous", desc: "Ring all members at once" },
  { value: "round_robin", label: "Round Robin", desc: "Rotate through members in order" },
  { value: "sequential", label: "Sequential", desc: "Ring members one by one by priority" },
];

const RingGroups = () => {
  const { user } = useAuth();
  const { orgId } = useOrgId();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [strategy, setStrategy] = useState("simultaneous");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [memberEmail, setMemberEmail] = useState("");
  const [addingMember, setAddingMember] = useState(false);

  const { data: ringGroups, isLoading } = useQuery({
    queryKey: ["ring-groups"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ring_groups")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: members } = useQuery({
    queryKey: ["ring-group-members"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ring_group_members")
        .select("*, profiles:member_user_id(full_name)")
        .order("priority");
      if (error) throw error;
      return data || [];
    },
  });

  const { data: profiles } = useQuery({
    queryKey: ["all-profiles"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id, full_name");
      return data || [];
    },
  });

  const handleCreate = async () => {
    if (!name.trim() || !user) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("ring_groups").insert({
        name: name.trim(),
        strategy,
        description: description.trim(),
        user_id: user.id,
        org_id: orgId,
      });
      if (error) throw error;
      toast.success("Ring group created");
      setCreateOpen(false);
      setName("");
      setStrategy("simultaneous");
      setDescription("");
      queryClient.invalidateQueries({ queryKey: ["ring-groups"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id: string, active: boolean) => {
    await supabase.from("ring_groups").update({ is_active: !active }).eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["ring-groups"] });
  };

  const handleDelete = async (id: string) => {
    await supabase.from("ring_groups").delete().eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["ring-groups"] });
    toast.success("Ring group deleted");
  };

  const handleAddMember = async (groupId: string) => {
    if (!memberEmail.trim()) return;
    setAddingMember(true);
    try {
      // Find user by name from profiles
      const profile = profiles?.find(p => 
        p.full_name?.toLowerCase().includes(memberEmail.toLowerCase())
      );
      if (!profile) {
        toast.error("User not found. Enter a team member's name.");
        return;
      }
      const existing = members?.find(m => m.ring_group_id === groupId && m.member_user_id === profile.id);
      if (existing) {
        toast.error("Already a member");
        return;
      }
      const currentMembers = members?.filter(m => m.ring_group_id === groupId) || [];
      const { error } = await supabase.from("ring_group_members").insert({
        ring_group_id: groupId,
        member_user_id: profile.id,
        priority: currentMembers.length,
      });
      if (error) throw error;
      toast.success(`Added ${profile.full_name}`);
      setMemberEmail("");
      queryClient.invalidateQueries({ queryKey: ["ring-group-members"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async (id: string) => {
    await supabase.from("ring_group_members").delete().eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["ring-group-members"] });
  };

  const handleUpdateStrategy = async (id: string, newStrategy: string) => {
    await supabase.from("ring_groups").update({ strategy: newStrategy }).eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["ring-groups"] });
    toast.success("Strategy updated");
  };

  const editGroup = ringGroups?.find(g => g.id === editId);
  const editMembers = members?.filter(m => m.ring_group_id === editId) || [];

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Ring Groups</h1>
            <p className="text-sm text-muted-foreground">Route inbound calls to groups of agents</p>
          </div>
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> New Ring Group
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-20" />)}</div>
        ) : !ringGroups || ringGroups.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Users className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-muted-foreground">No ring groups yet</p>
              <p className="text-xs text-muted-foreground mt-1">Create one to route inbound calls to multiple agents</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {ringGroups.map(group => {
              const groupMembers = members?.filter(m => m.ring_group_id === group.id) || [];
              const strategyInfo = STRATEGIES.find(s => s.value === group.strategy);
              return (
                <Card key={group.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Phone className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold">{group.name}</h3>
                            <Badge variant={group.is_active ? "default" : "secondary"} className="text-[10px]">
                              {group.is_active ? "Active" : "Inactive"}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                            <span>{strategyInfo?.label || group.strategy}</span>
                            <span>•</span>
                            <span>{groupMembers.length} member{groupMembers.length !== 1 ? "s" : ""}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch checked={group.is_active} onCheckedChange={() => handleToggle(group.id, group.is_active)} />
                        <Button variant="outline" size="sm" onClick={() => setEditId(group.id)}>
                          <Settings className="h-3.5 w-3.5 mr-1" /> Manage
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(group.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Create Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Create Ring Group</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Name</Label>
                <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Sales Team" />
              </div>
              <div>
                <Label>Ring Strategy</Label>
                <Select value={strategy} onValueChange={setStrategy}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STRATEGIES.map(s => (
                      <SelectItem key={s.value} value={s.value}>
                        <div>
                          <p>{s.label}</p>
                          <p className="text-xs text-muted-foreground">{s.desc}</p>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Description (optional)</Label>
                <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional description" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button onClick={handleCreate} disabled={!name.trim() || saving}>
                {saving ? "Creating..." : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit / Members Dialog */}
        <Dialog open={!!editId} onOpenChange={() => setEditId(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Manage: {editGroup?.name}</DialogTitle>
            </DialogHeader>
            {editGroup && (
              <div className="space-y-4">
                <div>
                  <Label>Ring Strategy</Label>
                  <Select value={editGroup.strategy} onValueChange={(v) => handleUpdateStrategy(editGroup.id, v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STRATEGIES.map(s => (
                        <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Members</Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      value={memberEmail}
                      onChange={e => setMemberEmail(e.target.value)}
                      placeholder="Search team member name..."
                      className="flex-1"
                    />
                    <Button size="sm" onClick={() => handleAddMember(editGroup.id)} disabled={addingMember || !memberEmail.trim()}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  {editMembers.length > 0 ? (
                    <Table className="mt-2">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Member</TableHead>
                          <TableHead className="w-20">Priority</TableHead>
                          <TableHead className="w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {editMembers.map(m => {
                          const profile = m.profiles as any;
                          return (
                            <TableRow key={m.id}>
                              <TableCell className="text-sm">{profile?.full_name || m.member_user_id.slice(0, 8)}</TableCell>
                              <TableCell className="text-sm text-muted-foreground">{m.priority}</TableCell>
                              <TableCell>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleRemoveMember(m.id)}>
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-2">No members yet. Add team members above.</p>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default RingGroups;
