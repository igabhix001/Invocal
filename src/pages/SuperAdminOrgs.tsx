import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { usePlatformAdmin } from "@/hooks/usePlatformAdmin";
import { invokeOrganizationManagement } from "@/lib/organizationManagement";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Building2, Plus, Search, MoreVertical, CheckCircle2, XCircle,
  Users, Phone, MessageSquare, Edit, Ban, RefreshCw, Eye, Mail, Copy,
} from "lucide-react";
import { toast } from "sonner";

interface Organization {
  id: string;
  name: string;
  slug: string;
  subscription_tier: string;
  is_active: boolean;
  created_at: string;
  max_users: number;
  max_leads: number;
  max_calls_per_month: number;
  max_sms_per_month: number;
  current_month_calls: number;
  current_month_sms: number;
  member_count?: number;
  lead_count?: number;
  call_count?: number;
}

const PLANS = ["trial", "starter", "growth", "business", "enterprise"] as const;
// -1 means unlimited
const PLAN_LIMITS: Record<string, { max_users: number; max_leads: number; max_calls_per_month: number; max_sms_per_month: number }> = {
  trial:      { max_users: 3,   max_leads: 1000,   max_calls_per_month: -1, max_sms_per_month: -1 },
  starter:    { max_users: 5,   max_leads: 5000,   max_calls_per_month: -1, max_sms_per_month: -1 },
  growth:     { max_users: 15,  max_leads: 25000,  max_calls_per_month: -1, max_sms_per_month: -1 },
  business:   { max_users: 50,  max_leads: 100000, max_calls_per_month: -1, max_sms_per_month: -1 },
  enterprise: { max_users: -1,  max_leads: -1,     max_calls_per_month: -1, max_sms_per_month: -1 },
};

const formatLimit = (value: number) => value === -1 ? "∞" : value.toLocaleString();

const tierColor: Record<string, string> = {
  trial:      "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  starter:    "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
  growth:     "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  business:   "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
  enterprise: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
};

export default function SuperAdminOrgs() {
  const navigate = useNavigate();
  const { isPlatformAdmin, loading: adminLoading } = usePlatformAdmin();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterTier, setFilterTier] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOrg, setEditOrg] = useState<Organization | null>(null);
  const [latestInvite, setLatestInvite] = useState<{ organizationName: string; email: string; inviteUrl: string | null; token: string } | null>(null);

  // Create org form state
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgEmail, setNewOrgEmail] = useState("");
  const [newOrgPlan, setNewOrgPlan] = useState<string>("trial");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (adminLoading) return;
    if (!isPlatformAdmin) { navigate("/"); return; }
    fetchOrgs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlatformAdmin, adminLoading]);

  const fetchOrgs = async () => {
    const { data, error } = await supabase
      .from("organizations")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) { toast.error("Failed to load organizations"); setLoading(false); return; }

    // Enrich with counts
    const enriched = await Promise.all((data || []).map(async (org) => {
      const [membersRes, leadsRes, callsRes] = await Promise.all([
        supabase.from("organization_members").select("id", { count: "exact", head: true }).eq("org_id", org.id).eq("is_active", true),
        supabase.from("leads").select("id", { count: "exact", head: true }).eq("org_id", org.id),
        supabase.from("calls").select("id", { count: "exact", head: true }).eq("org_id", org.id),
      ]);
      return { ...org, member_count: membersRes.count || 0, lead_count: leadsRes.count || 0, call_count: callsRes.count || 0 };
    }));

    setOrgs(enriched);
    setLoading(false);
  };

  const handleCreateOrg = async () => {
    if (!newOrgName.trim()) { toast.error("Organization name is required"); return; }
    if (!newOrgEmail.trim()) { toast.error("Owner email is required"); return; }
    setCreating(true);

    try {
      const data = await invokeOrganizationManagement<{
        organization: { id: string; name: string };
        invite: { email: string; invite_url: string | null; token: string };
      }>({
        action: "create_org",
        name: newOrgName.trim(),
        owner_email: newOrgEmail.trim(),
        plan: newOrgPlan,
        origin: window.location.origin,
      });

      setLatestInvite({
        organizationName: data.organization.name,
        email: data.invite.email,
        inviteUrl: data.invite.invite_url,
        token: data.invite.token,
      });

      if (data.invite.invite_url) {
        void navigator.clipboard?.writeText(data.invite.invite_url).catch(() => undefined);
      }

      toast.success(`Organization "${data.organization.name}" created. Invite link copied for ${data.invite.email}.`);
      setCreateOpen(false);
      setNewOrgName(""); setNewOrgEmail(""); setNewOrgPlan("trial");
      fetchOrgs();
    } catch (err: any) {
      toast.error(err.message || "Failed to create organization");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (org: Organization) => {
    const { error } = await supabase
      .from("organizations")
      .update({ is_active: !org.is_active })
      .eq("id", org.id);

    if (error) { toast.error("Failed to update status"); return; }
    toast.success(`Organization ${org.is_active ? "suspended" : "activated"}`);
    fetchOrgs();
  };

  const handleChangePlan = async (org: Organization, newPlan: string) => {
    const limits = PLAN_LIMITS[newPlan];
    const { error } = await supabase
      .from("organizations")
      .update({ subscription_tier: newPlan, ...limits })
      .eq("id", org.id);

    if (error) { toast.error("Failed to update plan"); return; }

    await supabase.from("platform_audit_log" as any).insert({
      action: "change_plan",
      target_type: "organization",
      target_id: org.id,
      details: { from: org.subscription_tier, to: newPlan },
    });

    toast.success(`Plan changed to ${newPlan}`);
    fetchOrgs();
  };

  const filtered = orgs.filter((o) => {
    const matchSearch = !search || o.name.toLowerCase().includes(search.toLowerCase()) || o.slug.includes(search.toLowerCase());
    const matchTier = filterTier === "all" || o.subscription_tier === filterTier;
    return matchSearch && matchTier;
  });

  if (adminLoading || loading) {
    return (
      <DashboardLayout title="Organizations" subtitle="Loading...">
        <div className="flex items-center justify-center h-64">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  if (!isPlatformAdmin) return null;

  return (
    <DashboardLayout title="Organizations" subtitle={`${orgs.length} total · ${orgs.filter(o => o.is_active).length} active`}>
      <div className="flex-1 overflow-auto p-6 space-y-4">

        {latestInvite && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Client Access Link Ready</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Share this link with <span className="font-medium text-foreground">{latestInvite.email}</span> to let them claim <span className="font-medium text-foreground">{latestInvite.organizationName}</span>.
              </p>
              <div className="flex gap-2">
                <Input value={latestInvite.inviteUrl || latestInvite.token} readOnly />
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    const value = latestInvite.inviteUrl || latestInvite.token;
                    await navigator.clipboard?.writeText(value);
                    toast.success("Invite link copied");
                  }}
                >
                  <Copy className="mr-2 h-4 w-4" />
                  Copy
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Toolbar */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search organizations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={filterTier} onValueChange={setFilterTier}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="All plans" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Plans</SelectItem>
              {PLANS.map(p => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={fetchOrgs} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button onClick={() => setCreateOpen(true)} className="ml-auto gap-2">
            <Plus className="h-4 w-4" /> New Organization
          </Button>
        </div>

        {/* Table */}
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-muted-foreground">Organization</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-muted-foreground">Plan</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-muted-foreground">Users</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-muted-foreground">Leads</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-muted-foreground">Calls</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-muted-foreground">SMS</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-muted-foreground">Created</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-muted-foreground">
                      No organizations found
                    </td>
                  </tr>
                ) : filtered.map((org) => (
                  <tr key={org.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                          {org.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium">{org.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">{org.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Select value={org.subscription_tier} onValueChange={(v) => handleChangePlan(org, v)}>
                        <SelectTrigger className="h-7 w-[120px] border-0 bg-transparent p-0 focus:ring-0">
                          <span className={`text-xs px-2 py-1 rounded-full font-medium capitalize ${tierColor[org.subscription_tier]}`}>
                            {org.subscription_tier}
                          </span>
                        </SelectTrigger>
                        <SelectContent>
                          {PLANS.map(p => (
                            <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-medium">{org.member_count}</span>
                      <span className="text-muted-foreground">/{formatLimit(org.max_users)}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-medium">{org.lead_count?.toLocaleString()}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-medium">{org.current_month_calls.toLocaleString()}</span>
                      {org.max_calls_per_month !== -1 && (
                        <span className="text-muted-foreground text-xs"> / {formatLimit(org.max_calls_per_month)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-medium">{org.current_month_sms.toLocaleString()}</span>
                      {org.max_sms_per_month !== -1 && (
                        <span className="text-muted-foreground text-xs"> / {formatLimit(org.max_sms_per_month)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {org.is_active
                        ? <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" />Active</span>
                        : <span className="inline-flex items-center gap-1 text-xs text-red-500"><XCircle className="h-3.5 w-3.5" />Suspended</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(org.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem onClick={() => setEditOrg(org)} className="gap-2">
                            <Edit className="h-4 w-4" /> Edit Details
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleToggleActive(org)}
                            className={`gap-2 ${org.is_active ? "text-red-600 focus:text-red-600" : "text-emerald-600 focus:text-emerald-600"}`}
                          >
                            {org.is_active ? <><Ban className="h-4 w-4" /> Suspend Org</> : <><CheckCircle2 className="h-4 w-4" /> Activate Org</>}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Create Org Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Create New Organization
              </DialogTitle>
              <DialogDescription>
                Set up a new client organization. They'll receive an invitation to complete setup.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="org-name">Organization Name *</Label>
                <Input
                  id="org-name"
                  placeholder="Acme Corp"
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="owner-email">Owner Email *</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="owner-email"
                    type="email"
                    placeholder="owner@acmecorp.com"
                    value={newOrgEmail}
                    onChange={(e) => setNewOrgEmail(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <p className="text-xs text-muted-foreground">Owner must register with this email to claim the org.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="plan">Subscription Plan</Label>
                <Select value={newOrgPlan} onValueChange={setNewOrgPlan}>
                  <SelectTrigger id="plan">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PLANS.map(p => (
                      <SelectItem key={p} value={p} className="capitalize">
                        <span className="capitalize font-medium">{p}</span>
                        <span className="ml-2 text-muted-foreground text-xs">
                          · {formatLimit(PLAN_LIMITS[p].max_users)} users, {formatLimit(PLAN_LIMITS[p].max_leads)} leads
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateOrg} disabled={creating} className="gap-2">
                {creating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Create Organization
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Org Dialog */}
        {editOrg && (
          <Dialog open={!!editOrg} onOpenChange={() => setEditOrg(null)}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Edit: {editOrg.name}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label>Organization Name</Label>
                  <Input
                    value={editOrg.name}
                    onChange={(e) => setEditOrg({ ...editOrg, name: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Max Users</Label>
                    <Input
                      type="number"
                      value={editOrg.max_users}
                      onChange={(e) => setEditOrg({ ...editOrg, max_users: parseInt(e.target.value) || 3 })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Max Leads</Label>
                    <Input
                      type="number"
                      value={editOrg.max_leads}
                      onChange={(e) => setEditOrg({ ...editOrg, max_leads: parseInt(e.target.value) || 1000 })}
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditOrg(null)}>Cancel</Button>
                <Button onClick={async () => {
                  const { error } = await supabase.from("organizations").update({
                    name: editOrg.name,
                    max_users: editOrg.max_users,
                    max_leads: editOrg.max_leads,
                  }).eq("id", editOrg.id);
                  if (error) { toast.error("Failed to update"); return; }
                  toast.success("Organization updated");
                  setEditOrg(null);
                  fetchOrgs();
                }}>
                  Save Changes
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </DashboardLayout>
  );
}
