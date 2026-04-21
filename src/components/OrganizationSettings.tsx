import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Building2, Key, Palette, Users, Eye, EyeOff, Save, RefreshCw } from "lucide-react";

interface Organization {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  settings: Record<string, any>;
  api_keys: Record<string, string>;
  subscription_tier: string;
  max_users: number;
  max_leads: number;
  max_calls_per_month: number;
  max_sms_per_month: number;
  current_month_calls: number;
  current_month_sms: number;
}

export function OrganizationSettings() {
  const { user } = useAuth();
  const [org, setOrg] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});

  // Form state
  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#3B82F6");
  const [secondaryColor, setSecondaryColor] = useState("#1E40AF");
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({
    retell_api_key: "",
    retell_agent_id: "",
    twilio_account_sid: "",
    twilio_auth_token: "",
    twilio_phone_number: "",
    resend_api_key: "",
    openai_api_key: "",
  });

  useEffect(() => {
    if (user) {
      fetchOrganization();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const fetchOrganization = async () => {
    try {
      const { data: membership, error: memberError } = await supabase
        .from("organization_members")
        .select("org_id")
        .eq("user_id", user?.id)
        .eq("is_active", true)
        .order("joined_at", { ascending: true })
        .limit(1)
        .single();

      if (memberError) throw memberError;

      const { data: orgData, error: orgError } = await supabase
        .from("organizations")
        .select("*")
        .eq("id", membership.org_id)
        .single();

      if (orgError) throw orgError;

      setOrg(orgData);
      setName(orgData.name);
      setLogoUrl(orgData.logo_url || "");
      setPrimaryColor(orgData.primary_color || "#3B82F6");
      setSecondaryColor(orgData.secondary_color || "#1E40AF");
      setApiKeys({
        retell_api_key: orgData.api_keys?.retell_api_key || "",
        retell_agent_id: orgData.api_keys?.retell_agent_id || "",
        twilio_account_sid: orgData.api_keys?.twilio_account_sid || "",
        twilio_auth_token: orgData.api_keys?.twilio_auth_token || "",
        twilio_phone_number: orgData.api_keys?.twilio_phone_number || "",
        resend_api_key: orgData.api_keys?.resend_api_key || "",
        openai_api_key: orgData.api_keys?.openai_api_key || "",
      });
    } catch (error: any) {
      console.error("Error fetching organization:", error);
      toast.error("Failed to load organization settings");
    } finally {
      setLoading(false);
    }
  };

  const saveGeneral = async () => {
    if (!org) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("organizations")
        .update({
          name,
          logo_url: logoUrl || null,
          primary_color: primaryColor,
          secondary_color: secondaryColor,
        })
        .eq("id", org.id);

      if (error) throw error;
      toast.success("Organization settings saved");
      fetchOrganization();
    } catch (error: any) {
      toast.error(error.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const saveApiKeys = async () => {
    if (!org) return;
    setSaving(true);
    try {
      // Filter out empty keys
      const filteredKeys: Record<string, string> = {};
      Object.entries(apiKeys).forEach(([key, value]) => {
        if (value && value.trim()) {
          filteredKeys[key] = value.trim();
        }
      });

      const { error } = await supabase
        .from("organizations")
        .update({ api_keys: filteredKeys })
        .eq("id", org.id);

      if (error) throw error;
      toast.success("API keys saved securely");
      fetchOrganization();
    } catch (error: any) {
      toast.error(error.message || "Failed to save API keys");
    } finally {
      setSaving(false);
    }
  };

  const toggleShowKey = (key: string) => {
    setShowKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const maskValue = (value: string) => {
    if (!value) return "";
    if (value.length <= 8) return "••••••••";
    return value.substring(0, 4) + "••••••••" + value.substring(value.length - 4);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!org) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <p className="text-muted-foreground">No organization found. Please contact support.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Organization Settings</h2>
        <p className="text-muted-foreground">
          Manage your organization's branding, API keys, and settings
        </p>
      </div>

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList>
          <TabsTrigger value="general" className="gap-2">
            <Building2 className="h-4 w-4" />
            General
          </TabsTrigger>
          <TabsTrigger value="branding" className="gap-2">
            <Palette className="h-4 w-4" />
            Branding
          </TabsTrigger>
          <TabsTrigger value="api-keys" className="gap-2">
            <Key className="h-4 w-4" />
            API Keys
          </TabsTrigger>
          <TabsTrigger value="usage" className="gap-2">
            <Users className="h-4 w-4" />
            Usage
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>General Settings</CardTitle>
              <CardDescription>Basic organization information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="org-name">Organization Name</Label>
                <Input
                  id="org-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Company Name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="org-slug">Organization Slug</Label>
                <Input id="org-slug" value={org.slug} disabled className="bg-muted" />
                <p className="text-xs text-muted-foreground">
                  Used in URLs: yourapp.com/book/{org.slug}
                </p>
              </div>
              <Button onClick={saveGeneral} disabled={saving}>
                {saving ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                Save Changes
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="branding">
          <Card>
            <CardHeader>
              <CardTitle>Branding</CardTitle>
              <CardDescription>Customize your organization's appearance</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="logo-url">Logo URL</Label>
                <Input
                  id="logo-url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://example.com/logo.png"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="primary-color">Primary Color</Label>
                  <div className="flex gap-2">
                    <Input
                      id="primary-color"
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-12 h-10 p-1"
                    />
                    <Input
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      placeholder="#3B82F6"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="secondary-color">Secondary Color</Label>
                  <div className="flex gap-2">
                    <Input
                      id="secondary-color"
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-12 h-10 p-1"
                    />
                    <Input
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      placeholder="#1E40AF"
                    />
                  </div>
                </div>
              </div>
              <Button onClick={saveGeneral} disabled={saving}>
                {saving ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                Save Branding
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="api-keys">
          <Card>
            <CardHeader>
              <CardTitle>API Keys</CardTitle>
              <CardDescription>
                Configure your own API keys for Retell, Twilio, and other services.
                Leave blank to use platform defaults.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Retell AI */}
              <div className="space-y-4">
                <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
                  Retell AI (Voice Calling)
                </h4>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="retell-api-key">Retell API Key</Label>
                    <div className="flex gap-2">
                      <Input
                        id="retell-api-key"
                        type={showKeys.retell_api_key ? "text" : "password"}
                        value={apiKeys.retell_api_key}
                        onChange={(e) => setApiKeys({ ...apiKeys, retell_api_key: e.target.value })}
                        placeholder="key_..."
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => toggleShowKey("retell_api_key")}
                      >
                        {showKeys.retell_api_key ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="retell-agent-id">Retell Agent ID</Label>
                    <Input
                      id="retell-agent-id"
                      value={apiKeys.retell_agent_id}
                      onChange={(e) => setApiKeys({ ...apiKeys, retell_agent_id: e.target.value })}
                      placeholder="agent_..."
                    />
                  </div>
                </div>
              </div>

              {/* Twilio */}
              <div className="space-y-4">
                <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
                  Twilio (SMS)
                </h4>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="twilio-sid">Account SID</Label>
                    <div className="flex gap-2">
                      <Input
                        id="twilio-sid"
                        type={showKeys.twilio_account_sid ? "text" : "password"}
                        value={apiKeys.twilio_account_sid}
                        onChange={(e) => setApiKeys({ ...apiKeys, twilio_account_sid: e.target.value })}
                        placeholder="AC..."
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => toggleShowKey("twilio_account_sid")}
                      >
                        {showKeys.twilio_account_sid ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="twilio-token">Auth Token</Label>
                    <div className="flex gap-2">
                      <Input
                        id="twilio-token"
                        type={showKeys.twilio_auth_token ? "text" : "password"}
                        value={apiKeys.twilio_auth_token}
                        onChange={(e) => setApiKeys({ ...apiKeys, twilio_auth_token: e.target.value })}
                        placeholder="••••••••"
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => toggleShowKey("twilio_auth_token")}
                      >
                        {showKeys.twilio_auth_token ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="twilio-phone">Phone Number</Label>
                    <Input
                      id="twilio-phone"
                      value={apiKeys.twilio_phone_number}
                      onChange={(e) => setApiKeys({ ...apiKeys, twilio_phone_number: e.target.value })}
                      placeholder="+1234567890"
                    />
                  </div>
                </div>
              </div>

              {/* Resend */}
              <div className="space-y-4">
                <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
                  Resend (Email)
                </h4>
                <div className="space-y-2">
                  <Label htmlFor="resend-key">Resend API Key</Label>
                  <div className="flex gap-2">
                    <Input
                      id="resend-key"
                      type={showKeys.resend_api_key ? "text" : "password"}
                      value={apiKeys.resend_api_key}
                      onChange={(e) => setApiKeys({ ...apiKeys, resend_api_key: e.target.value })}
                      placeholder="re_..."
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => toggleShowKey("resend_api_key")}
                    >
                      {showKeys.resend_api_key ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </div>

              <Button onClick={saveApiKeys} disabled={saving}>
                {saving ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                Save API Keys
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="usage">
          <Card>
            <CardHeader>
              <CardTitle>Usage & Limits</CardTitle>
              <CardDescription>
                Your current plan: <span className="font-medium capitalize">{org.subscription_tier}</span>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Users</p>
                  <p className="text-2xl font-bold">- / {org.max_users}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Leads</p>
                  <p className="text-2xl font-bold">- / {org.max_leads.toLocaleString()}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Calls This Month</p>
                  <p className="text-2xl font-bold">
                    {org.current_month_calls} / {org.max_calls_per_month.toLocaleString()}
                  </p>
                  <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{
                        width: `${Math.min((org.current_month_calls / org.max_calls_per_month) * 100, 100)}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">SMS This Month</p>
                  <p className="text-2xl font-bold">
                    {org.current_month_sms} / {org.max_sms_per_month.toLocaleString()}
                  </p>
                  <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{
                        width: `${Math.min((org.current_month_sms / org.max_sms_per_month) * 100, 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
