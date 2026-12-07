import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSubAccount } from "@/hooks/useSubAccount";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Building2, Users, Phone, Plus, ArrowRight, BarChart3, Key, AlertTriangle, Palette, Save, CreditCard, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { AgencyAnalytics } from "@/components/agency/AgencyAnalytics";

const AgencyDashboard = () => {
  const { agency, subAccounts, isAgencyOwner, createAgency, createSubAccount, refreshSubAccounts, setActiveSubAccountId } = useSubAccount();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "subaccounts";

  const [newAgencyName, setNewAgencyName] = useState("");
  const [newSubName, setNewSubName] = useState("");
  const [createAgencyOpen, setCreateAgencyOpen] = useState(false);
  const [createSubOpen, setCreateSubOpen] = useState(false);

  // Operator Invite Dialog
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteSubId, setInviteSubId] = useState("");
  const [inviting, setInviting] = useState(false);

  // Retell Key State
  const [retellKey, setRetellKey] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  // White-label State (synced when agencyDetail loads)
  const [brandName, setBrandName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#3b82f6");
  const [secondaryColor, setSecondaryColor] = useState("#1e40af");
  const [logoUrl, setLogoUrl] = useState("");
  const [faviconUrl, setFaviconUrl] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [savingBrand, setSavingBrand] = useState(false);

  const { data: agencyDetail, refetch: refetchAgencyDetail } = useQuery({
    queryKey: ["agency-detail", agency?.id],
    enabled: !!agency,
    queryFn: async () => {
      const { data } = await supabase
        .from("agencies")
        .select("*")
        .eq("id", agency!.id)
        .single();
      return data;
    },
  });

  useEffect(() => {
    const src = agencyDetail || agency;
    if (!src) return;
    setBrandName(src.name || "");
    setSubdomain(src.subdomain || "");
    setCustomDomain(src.custom_domain || "");
    setPrimaryColor(src.primary_color || "#3b82f6");
    setSecondaryColor(src.secondary_color || "#1e40af");
    setLogoUrl(src.logo_url || "");
    setFaviconUrl(src.favicon_url || "");
    setSupportEmail(src.support_email || "");
  }, [agencyDetail, agency]);

  const { data: stats } = useQuery({
    queryKey: ["agency-stats", agency?.id, subAccounts.length],
    enabled: !!agency,
    queryFn: async () => {
      const subIds = subAccounts.map((s) => s.id);
      if (subIds.length === 0) return { totalLeads: 0, totalCalls: 0 };

      const [leadsRes, callsRes] = await Promise.all([
        supabase.from("leads").select("id", { count: "exact", head: true }).in("sub_account_id", subIds),
        supabase.from("calls").select("id", { count: "exact", head: true }).in("sub_account_id", subIds),
      ]);

      return {
        totalLeads: leadsRes.count || 0,
        totalCalls: callsRes.count || 0,
      };
    },
  });

  const handleCreateAgency = async () => {
    if (!newAgencyName.trim()) return;
    const ag = await createAgency(newAgencyName.trim());
    if (ag) {
      toast.success("Agency created");
      setCreateAgencyOpen(false);
      setNewAgencyName("");
      refreshSubAccounts();
    } else {
      toast.error("Failed to create agency");
    }
  };

  const handleCreateSub = async () => {
    if (!newSubName.trim()) return;
    const sa = await createSubAccount(newSubName.trim());
    if (sa) {
      toast.success("Sub-account created");
      setCreateSubOpen(false);
      setNewSubName("");
    } else {
      toast.error("Failed to create sub-account");
    }
  };

  const handleInviteOperator = async () => {
    if (!agency || !inviteEmail.trim() || !inviteSubId) return;
    setInviting(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-invitation", {
        body: {
          email: inviteEmail.trim().toLowerCase(),
          role: "operator",
          agency_id: agency.id,
          sub_account_id: inviteSubId,
          host_domain: window.location.origin,
        },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message || "Failed to send operator invite");
      toast.success(`Single-use invite dispatched to ${inviteEmail.trim()}`);
      setInviteOpen(false);
      setInviteEmail("");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to invite operator");
    } finally {
      setInviting(false);
    }
  };

  const handleSaveRetellKey = async () => {
    if (!agency || !retellKey.trim() || !user) return;
    setSavingKey(true);
    try {
      const { error } = await supabase.rpc("encrypt_agency_retell_key", {
        agency_uuid: agency.id,
        raw_key: retellKey.trim(),
        secret_phrase: agency.id,
      });

      if (error) throw error;
      toast.success("Agency Retell API key encrypted and saved.");
      setRetellKey("");
      refetchAgencyDetail();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save Retell Key");
    } finally {
      setSavingKey(false);
    }
  };

  const handleSaveBranding = async () => {
    if (!agency) return;
    setSavingBrand(true);
    try {
      const { error } = await supabase
        .from("agencies")
        .update({
          name: brandName.trim() || agency.name,
          subdomain: subdomain.trim().toLowerCase() || null,
          custom_domain: customDomain.trim().toLowerCase() || null,
          primary_color: primaryColor,
          secondary_color: secondaryColor,
          logo_url: logoUrl.trim() || null,
          favicon_url: faviconUrl.trim() || null,
          support_email: supportEmail.trim() || null,
        })
        .eq("id", agency.id);

      if (error) throw error;
      toast.success("Agency white-label settings updated.");
      await Promise.all([refetchAgencyDetail(), refreshSubAccounts()]);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save white-label settings");
    } finally {
      setSavingBrand(false);
    }
  };

  const switchInto = (id: string) => {
    setActiveSubAccountId(id);
    navigate("/dashboard");
  };

  if (!agency) {
    return (
      <DashboardLayout title="Agency Setup" subtitle="Create your agency workspace">
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 p-4 text-center">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <Building2 className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold font-display">No Agency Setup Yet</h2>
          <p className="text-sm text-muted-foreground max-w-md">
            Setup your agency to manage client sub-accounts, team members, custom branding, and Retell API keys.
          </p>
          <Button onClick={() => setCreateAgencyOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" /> Create Agency
          </Button>

          <Dialog open={createAgencyOpen} onOpenChange={setCreateAgencyOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader><DialogTitle>Create Agency</DialogTitle></DialogHeader>
              <Input placeholder="Agency name" value={newAgencyName} onChange={(e) => setNewAgencyName(e.target.value)} />
              <DialogFooter><Button onClick={handleCreateAgency}>Create</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title={`Agency Overview: ${agency.name}`} subtitle="Multi-tenant management, Retell API key, and client sub-accounts">
      <div className="p-4 sm:p-6 space-y-6">
        {!agencyDetail?.retell_api_key_encrypted && (
          <div className="flex items-center gap-3 p-4 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <div className="flex-1 text-xs">
              <p className="font-semibold text-sm">Agency Retell API Key Required</p>
              <p>Your agency requires an encrypted Retell API key to enable voice calling across operators and campaigns.</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Sub-Accounts</p>
                <p className="text-2xl font-bold font-display">{subAccounts.length}</p>
              </div>
              <Users className="h-5 w-5 text-primary" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Total Leads</p>
                <p className="text-2xl font-bold font-display">{stats?.totalLeads || 0}</p>
              </div>
              <Users className="h-5 w-5 text-emerald-500" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Total Calls</p>
                <p className="text-2xl font-bold font-display">{stats?.totalCalls || 0}</p>
              </div>
              <Phone className="h-5 w-5 text-blue-500" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Platform Access</p>
                <p className="text-2xl font-bold font-display capitalize">{agencyDetail?.stripe_subscription_status || "Active"}</p>
              </div>
              <CreditCard className="h-5 w-5 text-indigo-500" />
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={(val) => setSearchParams({ tab: val })} className="space-y-4">
          <TabsList>
            <TabsTrigger value="subaccounts" className="gap-2"><Users className="h-4 w-4" /> Sub-Accounts ({subAccounts.length})</TabsTrigger>
            <TabsTrigger value="retell" className="gap-2"><Key className="h-4 w-4" /> Retell API Key</TabsTrigger>
            <TabsTrigger value="branding" className="gap-2"><Palette className="h-4 w-4" /> White-Label Settings</TabsTrigger>
            <TabsTrigger value="analytics" className="gap-2"><BarChart3 className="h-4 w-4" /> Aggregate Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="subaccounts" className="space-y-4">
            <div className="flex justify-between items-center flex-wrap gap-2">
              <h3 className="text-sm font-semibold">Managed Operator Accounts</h3>
              {isAgencyOwner && (
                <div className="flex gap-2">
                  {subAccounts.length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => { setInviteSubId(subAccounts[0].id); setInviteOpen(true); }}
                      className="gap-1.5"
                    >
                      <UserPlus className="h-4 w-4" /> Invite Operator
                    </Button>
                  )}
                  <Button size="sm" onClick={() => setCreateSubOpen(true)} className="gap-1.5">
                    <Plus className="h-4 w-4" /> Add Sub-Account
                  </Button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {subAccounts.map((sa) => (
                <Card key={sa.id} className="hover:border-primary/50 transition-colors">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center justify-between">
                      <span>{sa.name}</span>
                      <Badge variant={sa.status === "active" ? "default" : "secondary"} className="text-[10px]">{sa.status}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs text-muted-foreground">
                    <p>Created: {new Date(sa.created_at).toLocaleDateString()}</p>
                    <div className="flex items-center gap-2 pt-2 border-t">
                      <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={() => switchInto(sa.id)}>
                        <span>Switch Context</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="retell">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Key className="h-4 w-4 text-primary" />
                  Agency Retell API Credentials (Encrypted at Rest)
                </CardTitle>
                <CardDescription>
                  Store your Agency Retell API key. This single key is shared across all sub-accounts under <strong>{agency.name}</strong>. Our system never invoices for Retell usage.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 max-w-md">
                <div className="space-y-2">
                  <Label>Agency Retell API Key</Label>
                  <Input
                    type="password"
                    value={retellKey}
                    onChange={(e) => setRetellKey(e.target.value)}
                    placeholder={agencyDetail?.retell_api_key_encrypted ? "•••••••••••• (configured - enter new key to rotate)" : "key_retell_..."}
                  />
                  <p className="text-[10px] text-muted-foreground">Key is stored encrypted at rest via pgcrypto symmetric encryption.</p>
                </div>
                <Button onClick={handleSaveRetellKey} disabled={!retellKey.trim() || savingKey} className="gap-2">
                  <Save className="h-4 w-4" />
                  {savingKey ? "Encrypting & Saving..." : "Save Retell Key"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="branding">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Palette className="h-4 w-4 text-primary" />
                  White-Label Branding & Domain Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 max-w-lg">
                <div className="space-y-2">
                  <Label>Brand / Agency Name</Label>
                  <Input value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="Acme Agency" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Subdomain (acme.ourplatform.com)</Label>
                    <Input value={subdomain} onChange={(e) => setSubdomain(e.target.value.toLowerCase())} placeholder="acme" />
                  </div>
                  <div className="space-y-2">
                    <Label>Custom Domain (CNAME)</Label>
                    <Input value={customDomain} onChange={(e) => setCustomDomain(e.target.value.toLowerCase())} placeholder="telecalling.acme.com" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Logo URL</Label>
                    <Input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://.../logo.png" />
                  </div>
                  <div className="space-y-2">
                    <Label>Favicon URL</Label>
                    <Input value={faviconUrl} onChange={(e) => setFaviconUrl(e.target.value)} placeholder="https://.../favicon.ico" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Support Email</Label>
                  <Input type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} placeholder="support@acme.com" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Primary Brand Color</Label>
                    <div className="flex items-center gap-3">
                      <Input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="w-12 h-9 p-1" />
                      <Input value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="font-mono text-xs" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Secondary Brand Color</Label>
                    <div className="flex items-center gap-3">
                      <Input type="color" value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} className="w-12 h-9 p-1" />
                      <Input value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} className="font-mono text-xs" />
                    </div>
                  </div>
                </div>
                <Button onClick={handleSaveBranding} disabled={savingBrand} className="gap-2">
                  <Save className="h-4 w-4" />
                  {savingBrand ? "Saving..." : "Save Branding"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics">
            <AgencyAnalytics />
          </TabsContent>
        </Tabs>

        <Dialog open={createSubOpen} onOpenChange={setCreateSubOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader><DialogTitle>New Sub-Account</DialogTitle></DialogHeader>
            <Input placeholder="Sub-account name" value={newSubName} onChange={(e) => setNewSubName(e.target.value)} />
            <DialogFooter><Button onClick={handleCreateSub}>Create Sub-Account</Button></DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Invite Operator to Sub-Account</DialogTitle>
              <DialogDescription>
                Sends a single-use, 72-hour expiring link locked to your agency and selected sub-account.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="space-y-1">
                <Label>Operator Email *</Label>
                <Input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="operator@agency.com"
                />
              </div>
              <div className="space-y-1">
                <Label>Assign Sub-Account *</Label>
                <Select value={inviteSubId} onValueChange={setInviteSubId}>
                  <SelectTrigger><SelectValue placeholder="Select sub-account" /></SelectTrigger>
                  <SelectContent>
                    {subAccounts.map((sa) => (
                      <SelectItem key={sa.id} value={sa.id}>{sa.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
              <Button onClick={handleInviteOperator} disabled={!inviteEmail.trim() || !inviteSubId || inviting}>
                {inviting ? "Sending..." : "Send Single-Use Invite"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default AgencyDashboard;
