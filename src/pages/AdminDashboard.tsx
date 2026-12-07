import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/hooks/useAdmin";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import {
  Users, Building2, Shield, Search, Plus, Ban, Trash2, RefreshCw,
  ScrollText, AlertTriangle, Key, ExternalLink, CheckCircle, CreditCard
} from "lucide-react";
import { format } from "date-fns";

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdmin();
  const { user } = useAuth();

  const [agencies, setAgencies] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Dialog States
  const [createAgencyOpen, setCreateAgencyOpen] = useState(false);
  const [newAgencyName, setNewAgencyName] = useState("");
  const [newSubdomain, setNewSubdomain] = useState("");
  const [newCustomDomain, setNewCustomDomain] = useState("");
  const [newRetellKey, setNewRetellKey] = useState("");
  const [newOwnerEmail, setNewOwnerEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Invite Owner Dialog
  const [inviteTargetAgency, setInviteTargetAgency] = useState<any | null>(null);
  const [inviteOwnerEmail, setInviteOwnerEmail] = useState("");

  // Suspend / Delete Dialog
  const [actionTarget, setActionTarget] = useState<any | null>(null);
  const [actionType, setActionType] = useState<"suspend" | "unsuspend" | "soft_delete" | "restore" | null>(null);
  const [actionReason, setActionReason] = useState("");

  useEffect(() => {
    if (adminLoading) return;
    if (!isAdmin) {
      toast.error("Access denied. Super Admin role required.");
      navigate("/");
      return;
    }
    fetchData();
  }, [isAdmin, adminLoading, navigate]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [agenciesRes, auditRes, profilesRes, rolesRes] = await Promise.all([
        supabase.from("agencies").select("*, sub_accounts(id, name, status)").order("created_at", { ascending: false }),
        supabase.from("admin_audit_trail").select("*").order("created_at", { ascending: false }).limit(100),
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("*"),
      ]);

      setAgencies(agenciesRes.data || []);
      setAuditLogs(auditRes.data || []);
      setUsers(profilesRes.data || []);
      setRoles(rolesRes.data || []);
    } catch (e: any) {
      toast.error(e.message || "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAgency = async () => {
    if (!newAgencyName.trim() || !user) return;
    setIsSubmitting(true);
    try {
      const { data: agency, error } = await supabase
        .from("agencies")
        .insert({
          name: newAgencyName.trim(),
          owner_user_id: user.id,
          subdomain: newSubdomain.trim() || null,
          custom_domain: newCustomDomain.trim() || null,
          status: "active",
        })
        .select()
        .single();

      if (error) throw error;

      // Encrypt Retell API Key if provided (keyed consistently by agency.id)
      if (newRetellKey.trim() && agency) {
        const { error: encErr } = await supabase.rpc("encrypt_agency_retell_key", {
          agency_uuid: agency.id,
          raw_key: newRetellKey.trim(),
          secret_phrase: agency.id,
        });
        if (encErr) throw encErr;
      }

      // Send single-use hashed invitation to Agency Owner if email provided
      if (newOwnerEmail.trim() && agency) {
        const { error: invErr } = await supabase.functions.invoke("create-invitation", {
          body: {
            email: newOwnerEmail.trim().toLowerCase(),
            role: "agency_owner",
            agency_id: agency.id,
            host_domain: window.location.origin,
          },
        });
        if (invErr) {
          toast.warning(`Agency created, but owner invite failed: ${invErr.message}`);
        }
      }

      // Log audit trail
      await supabase.from("admin_audit_trail").insert({
        actor_id: user.id,
        actor_role: "super_admin",
        target_id: agency.id,
        target_type: "agency",
        action: "restore",
        reason: "Initial Agency Creation",
        metadata: { name: newAgencyName, subdomain: newSubdomain, invited_owner: newOwnerEmail.trim() || null },
      });

      toast.success(`Agency "${newAgencyName}" created successfully!`);
      setCreateAgencyOpen(false);
      setNewAgencyName("");
      setNewSubdomain("");
      setNewCustomDomain("");
      setNewRetellKey("");
      setNewOwnerEmail("");
      fetchData();
    } catch (e: any) {
      toast.error(e.message || "Failed to create agency");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInviteAgencyOwner = async () => {
    if (!inviteTargetAgency || !inviteOwnerEmail.trim()) return;
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-invitation", {
        body: {
          email: inviteOwnerEmail.trim().toLowerCase(),
          role: "agency_owner",
          agency_id: inviteTargetAgency.id,
          host_domain: window.location.origin,
        },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message || "Failed to send invitation");
      toast.success(`Agency Owner invite sent to ${inviteOwnerEmail.trim()}`);
      setInviteTargetAgency(null);
      setInviteOwnerEmail("");
    } catch (e: any) {
      toast.error(e.message || "Failed to invite agency owner");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExecuteLifecycleAction = async () => {
    if (!actionTarget || !actionType || !actionReason.trim() || !user) return;
    setIsSubmitting(true);
    try {
      let updatePayload: Record<string, any> = {};

      if (actionType === "suspend") {
        updatePayload = { status: "suspended" };
      } else if (actionType === "unsuspend") {
        updatePayload = { status: "active" };
      } else if (actionType === "soft_delete") {
        updatePayload = { status: "soft_deleted", deleted_at: new Date().toISOString() };
      } else if (actionType === "restore") {
        updatePayload = { status: "active", deleted_at: null };
      }

      const { error } = await supabase
        .from("agencies")
        .update(updatePayload)
        .eq("id", actionTarget.id);

      if (error) throw error;

      // Log audit action
      await supabase.from("admin_audit_trail").insert({
        actor_id: user.id,
        actor_role: "super_admin",
        target_id: actionTarget.id,
        target_type: "agency",
        action: actionType === "unsuspend" ? "restore" : actionType,
        reason: actionReason.trim(),
        metadata: { agency_name: actionTarget.name, previous_status: actionTarget.status },
      });

      toast.success(`Agency ${actionTarget.name} updated to ${updatePayload.status || actionType}`);
      setActionTarget(null);
      setActionType(null);
      setActionReason("");
      fetchData();
    } catch (e: any) {
      toast.error(e.message || "Failed to update agency lifecycle state");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredAgencies = agencies.filter((a) =>
    a.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.subdomain?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.custom_domain?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <DashboardLayout title="Super Admin Dashboard" subtitle="Platform-wide Agency Reseller Control & Audit Trail">
      <div className="flex-1 overflow-auto p-4 sm:p-6 space-y-6">
        
        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Total Agencies</p>
                <p className="text-2xl font-bold font-display">{agencies.length}</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <Building2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Active Sub-Accounts</p>
                <p className="text-2xl font-bold font-display">
                  {agencies.reduce((acc, a) => acc + (a.sub_accounts?.length || 0), 0)}
                </p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                <Users className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Platform Billing</p>
                <p className="text-2xl font-bold font-display">Stripe Active</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500">
                <CreditCard className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Audit Logs</p>
                <p className="text-2xl font-bold font-display">{auditLogs.length}</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500">
                <ScrollText className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Tabs */}
        <Tabs defaultValue="agencies" className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <TabsList>
              <TabsTrigger value="agencies" className="gap-2">
                <Building2 className="h-4 w-4" /> Agencies ({agencies.length})
              </TabsTrigger>
              <TabsTrigger value="audit" className="gap-2">
                <ScrollText className="h-4 w-4" /> Audit Trail ({auditLogs.length})
              </TabsTrigger>
              <TabsTrigger value="users" className="gap-2">
                <Users className="h-4 w-4" /> User Directory ({users.length})
              </TabsTrigger>
            </TabsList>

            <Button size="sm" onClick={() => setCreateAgencyOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" /> Create New Agency
            </Button>
          </div>

          {/* Agencies Tab */}
          <TabsContent value="agencies" className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search agencies by name, subdomain, domain..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 text-xs"
                />
              </div>
            </div>

            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Agency Name</TableHead>
                      <TableHead>Subdomain / Custom Domain</TableHead>
                      <TableHead>Sub-Accounts</TableHead>
                      <TableHead>Retell Key</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAgencies.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-sm">
                          No agencies found. Click "Create New Agency" to add one.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredAgencies.map((agency) => (
                        <TableRow key={agency.id}>
                          <TableCell className="font-semibold text-sm">
                            {agency.name}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono">
                            {agency.subdomain ? `${agency.subdomain}.ourplatform.com` : "—"}
                            {agency.custom_domain && (
                              <div className="text-emerald-500 font-semibold flex items-center gap-1">
                                <ExternalLink className="h-3 w-3" /> {agency.custom_domain}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs font-semibold">
                            <Badge variant="outline">{agency.sub_accounts?.length || 0} Operators</Badge>
                          </TableCell>
                          <TableCell className="text-xs">
                            {agency.retell_api_key_encrypted ? (
                              <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 gap-1">
                                <Key className="h-3 w-3" /> Encrypted
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-amber-500">Missing Key</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            {agency.status === "active" && <Badge className="bg-emerald-500 text-white">Active</Badge>}
                            {agency.status === "suspended" && <Badge variant="destructive" className="gap-1"><Ban className="h-3 w-3" /> Suspended</Badge>}
                            {agency.status === "soft_deleted" && <Badge variant="outline" className="text-rose-500 border-rose-500 gap-1"><Trash2 className="h-3 w-3" /> Soft-Deleted</Badge>}
                          </TableCell>
                          <TableCell className="space-x-1">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => { setInviteTargetAgency(agency); setInviteOwnerEmail(""); }}
                            >
                              Invite Owner
                            </Button>
                            {agency.status === "active" ? (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 text-xs text-amber-500 hover:text-amber-600"
                                  onClick={() => { setActionTarget(agency); setActionType("suspend"); }}
                                >
                                  Suspend
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 text-xs text-destructive"
                                  onClick={() => { setActionTarget(agency); setActionType("soft_delete"); }}
                                >
                                  Delete
                                </Button>
                              </>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs text-emerald-500"
                                onClick={() => { setActionTarget(agency); setActionType("restore"); }}
                              >
                                Restore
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

          {/* Audit Trail Tab */}
          <TabsContent value="audit">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ScrollText className="h-4 w-4 text-primary" />
                  Administrative Audit Trail
                </CardTitle>
                <CardDescription>
                  Immutable audit records of all suspend, delete, restore, and reassign actions across the platform.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Actor Role</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Target Type</TableHead>
                      <TableHead>Reason</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditLogs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground text-sm">
                          No audit trail events recorded yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      auditLogs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="text-xs font-mono">
                            {format(new Date(log.created_at), "MMM d, HH:mm:ss")}
                          </TableCell>
                          <TableCell className="text-xs font-semibold">
                            <Badge variant="outline">{log.actor_role}</Badge>
                          </TableCell>
                          <TableCell className="text-xs font-semibold">
                            {log.action === "suspend" && <span className="text-amber-500 uppercase font-bold">SUSPEND</span>}
                            {log.action === "soft_delete" && <span className="text-rose-500 uppercase font-bold">SOFT_DELETE</span>}
                            {log.action === "restore" && <span className="text-emerald-500 uppercase font-bold">RESTORE</span>}
                            {log.action === "reassign_data" && <span className="text-blue-500 uppercase font-bold">REASSIGN</span>}
                          </TableCell>
                          <TableCell className="text-xs">{log.target_type}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{log.reason}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* User Directory Tab */}
          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Global User Directory
                </CardTitle>
                <CardDescription>
                  All platform accounts and their assigned RBAC roles.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Created</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-8 text-muted-foreground text-sm">
                          No users found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      users.map((u) => {
                        const userRoles = roles.filter((r) => r.user_id === u.id).map((r) => r.role);
                        return (
                          <TableRow key={u.id}>
                            <TableCell className="text-xs">
                              <div className="font-semibold">{u.full_name || "Unnamed User"}</div>
                              <div className="text-muted-foreground font-mono text-[11px]">{u.id}</div>
                            </TableCell>
                            <TableCell className="space-x-1">
                              {(userRoles.length > 0 ? userRoles : ["user"]).map((r: string) => (
                                <Badge key={r} variant="outline" className="text-[10px]">{r}</Badge>
                              ))}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {u.created_at ? format(new Date(u.created_at), "MMM d, yyyy") : "—"}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Create Agency Dialog */}
      <Dialog open={createAgencyOpen} onOpenChange={setCreateAgencyOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Agency</DialogTitle>
            <DialogDescription>
              Set up an agency account with custom branding, optional owner invitation, and Retell API credentials.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Agency Name *</Label>
              <Input
                value={newAgencyName}
                onChange={(e) => setNewAgencyName(e.target.value)}
                placeholder="e.g. Apex Marketing Solutions"
              />
            </div>
            <div className="space-y-1">
              <Label>Invite Agency Owner Email (Optional)</Label>
              <Input
                type="email"
                value={newOwnerEmail}
                onChange={(e) => setNewOwnerEmail(e.target.value)}
                placeholder="owner@apexmarketing.com"
              />
              <p className="text-[10px] text-muted-foreground">Sends a single-use 72h invite link so the owner sets their own password.</p>
            </div>
            <div className="space-y-1">
              <Label>Subdomain (e.g. 'apex' for apex.ourplatform.com)</Label>
              <Input
                value={newSubdomain}
                onChange={(e) => setNewSubdomain(e.target.value.toLowerCase())}
                placeholder="apex"
              />
            </div>
            <div className="space-y-1">
              <Label>Custom Domain (CNAME e.g. telecalling.apex.com)</Label>
              <Input
                value={newCustomDomain}
                onChange={(e) => setNewCustomDomain(e.target.value.toLowerCase())}
                placeholder="telecalling.apex.com"
              />
            </div>
            <div className="space-y-1">
              <Label>Agency Retell API Key (Encrypted at Rest)</Label>
              <Input
                type="password"
                value={newRetellKey}
                onChange={(e) => setNewRetellKey(e.target.value)}
                placeholder="key_retell_..."
              />
              <p className="text-[10px] text-muted-foreground">Stored encrypted at rest via pgcrypto. Shared across this agency's operators.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateAgencyOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateAgency} disabled={!newAgencyName.trim() || isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Agency"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suspend / Delete Confirmation Dialog */}
      <Dialog open={!!actionTarget} onOpenChange={() => setActionTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              <span>Confirm {actionType?.toUpperCase()} for {actionTarget?.name}</span>
            </DialogTitle>
            <DialogDescription>
              {actionType === "suspend" && "Suspension locks all logins under this agency immediately. Data remains intact."}
              {actionType === "soft_delete" && "Soft deletion marks data as inaccessible with a 30-day retention window before hard purging."}
              {actionType === "restore" && "Restoration reactivates agency logins and restores app access."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label>Mandatory Audit Reason *</Label>
            <Input
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="e.g. Terms violation / Customer requested cancellation"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionTarget(null)}>Cancel</Button>
            <Button
              variant={actionType === "restore" ? "default" : "destructive"}
              onClick={handleExecuteLifecycleAction}
              disabled={!actionReason.trim() || isSubmitting}
            >
              {isSubmitting ? "Processing..." : `Confirm ${actionType?.toUpperCase()}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite Agency Owner Dialog */}
      <Dialog open={!!inviteTargetAgency} onOpenChange={() => setInviteTargetAgency(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite Agency Owner — {inviteTargetAgency?.name}</DialogTitle>
            <DialogDescription>
              Send a single-use, 72-hour expiring invite link locked to this agency.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label>Owner Email *</Label>
            <Input
              type="email"
              value={inviteOwnerEmail}
              onChange={(e) => setInviteOwnerEmail(e.target.value)}
              placeholder="owner@agency.com"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteTargetAgency(null)}>Cancel</Button>
            <Button onClick={handleInviteAgencyOwner} disabled={!inviteOwnerEmail.trim() || isSubmitting}>
              {isSubmitting ? "Sending..." : "Send Single-Use Invite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default AdminDashboard;
