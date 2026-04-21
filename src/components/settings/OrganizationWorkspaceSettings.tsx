import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Building2,
  Eye,
  EyeOff,
  Key,
  Palette,
  RefreshCw,
  Save,
  Shield,
  Users,
} from "lucide-react";
import {
  type ManagedOrganization,
  type OrgApiKeyField,
  invokeOrganizationManagement,
} from "@/lib/organizationManagement";

const emptyApiKeys: Record<OrgApiKeyField, string> = {
  retell_api_key: "",
  retell_agent_id: "",
  twilio_account_sid: "",
  twilio_auth_token: "",
  twilio_phone_number: "",
  resend_api_key: "",
  openai_api_key: "",
  google_client_id: "",
  google_client_secret: "",
};

const apiSections: Array<{
  title: string;
  description: string;
  fields: Array<{
    key: OrgApiKeyField;
    label: string;
    placeholder: string;
    secret?: boolean;
  }>;
}> = [
  {
    title: "Retell AI",
    description: "Voice agent credentials used for outbound and inbound calling.",
    fields: [
      { key: "retell_api_key", label: "Retell API Key", placeholder: "key_...", secret: true },
      { key: "retell_agent_id", label: "Retell Agent ID", placeholder: "agent_..." },
    ],
  },
  {
    title: "Twilio",
    description: "SMS and phone credentials for messaging and telephony.",
    fields: [
      { key: "twilio_account_sid", label: "Account SID", placeholder: "AC...", secret: true },
      { key: "twilio_auth_token", label: "Auth Token", placeholder: "••••••••", secret: true },
      { key: "twilio_phone_number", label: "Phone Number", placeholder: "+1234567890" },
    ],
  },
  {
    title: "Resend",
    description: "Email delivery credentials for transactional messaging.",
    fields: [
      { key: "resend_api_key", label: "Resend API Key", placeholder: "re_...", secret: true },
    ],
  },
  {
    title: "OpenAI",
    description: "Optional org-specific AI key override.",
    fields: [
      { key: "openai_api_key", label: "OpenAI API Key", placeholder: "sk-...", secret: true },
    ],
  },
];

function formatLimit(value: number) {
  return value === -1 ? "Unlimited" : value.toLocaleString();
}

function formatUsage(current: number, limit: number) {
  if (limit === -1) {
    return `${current.toLocaleString()} / Unlimited`;
  }
  return `${current.toLocaleString()} / ${limit.toLocaleString()}`;
}

function getUsageWidth(current: number, limit: number) {
  if (limit <= 0) return 0;
  return Math.min((current / limit) * 100, 100);
}

type SettingsPayload = {
  organization: ManagedOrganization | null;
  membership: { org_id: string; role: string } | null;
  platform_only: boolean;
  api_key_status: Partial<Record<OrgApiKeyField, boolean>>;
};

export function OrganizationWorkspaceSettings() {
  const { user } = useAuth();
  const [organization, setOrganization] = useState<ManagedOrganization | null>(null);
  const [platformOnly, setPlatformOnly] = useState(false);
  const [membershipRole, setMembershipRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [savingKeys, setSavingKeys] = useState(false);
  const [showKeys, setShowKeys] = useState<Partial<Record<OrgApiKeyField, boolean>>>({});
  const [apiKeyStatus, setApiKeyStatus] = useState<Partial<Record<OrgApiKeyField, boolean>>>({});
  const [clearKeys, setClearKeys] = useState<Partial<Record<OrgApiKeyField, boolean>>>({});
  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#3B82F6");
  const [secondaryColor, setSecondaryColor] = useState("#1E40AF");
  const [apiKeys, setApiKeys] = useState<Record<OrgApiKeyField, string>>(emptyApiKeys);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    void loadSettings();
  }, [user]);

  const roleLabel = useMemo(() => {
    if (!membershipRole) return null;
    return membershipRole.charAt(0).toUpperCase() + membershipRole.slice(1);
  }, [membershipRole]);

  async function loadSettings() {
    setLoading(true);
    try {
      const response = await invokeOrganizationManagement<SettingsPayload>({ action: "get_settings" });
      setPlatformOnly(response.platform_only);
      setMembershipRole(response.membership?.role || null);
      setApiKeyStatus(response.api_key_status || {});
      setClearKeys({});
      setApiKeys(emptyApiKeys);

      if (!response.organization) {
        setOrganization(null);
        return;
      }

      setOrganization(response.organization);
      setName(response.organization.name);
      setLogoUrl(response.organization.logo_url || "");
      setPrimaryColor(response.organization.primary_color || "#3B82F6");
      setSecondaryColor(response.organization.secondary_color || "#1E40AF");
    } catch (error: any) {
      toast.error(error.message || "Failed to load organization settings");
    } finally {
      setLoading(false);
    }
  }

  async function saveGeneral() {
    if (!organization) return;

    setSavingGeneral(true);
    try {
      const response = await invokeOrganizationManagement<Pick<SettingsPayload, "organization" | "api_key_status">>({
        action: "update_general",
        name,
        logo_url: logoUrl,
        primary_color: primaryColor,
        secondary_color: secondaryColor,
      });

      if (response.organization) {
        setOrganization(response.organization);
        setName(response.organization.name);
        setLogoUrl(response.organization.logo_url || "");
        setPrimaryColor(response.organization.primary_color || "#3B82F6");
        setSecondaryColor(response.organization.secondary_color || "#1E40AF");
      }

      setApiKeyStatus(response.api_key_status || {});
      toast.success("Organization settings saved");
    } catch (error: any) {
      toast.error(error.message || "Failed to save settings");
    } finally {
      setSavingGeneral(false);
    }
  }

  async function saveApiKeys() {
    if (!organization) return;

    const nextApiKeys = Object.entries(apiKeys).reduce<Partial<Record<OrgApiKeyField, string>>>((acc, [key, value]) => {
      const field = key as OrgApiKeyField;
      if (value.trim()) {
        acc[field] = value.trim();
      }
      return acc;
    }, {});

    const nextClearKeys = Object.entries(clearKeys)
      .filter(([, shouldClear]) => !!shouldClear)
      .map(([key]) => key as OrgApiKeyField);

    if (Object.keys(nextApiKeys).length === 0 && nextClearKeys.length === 0) {
      toast.error("Enter a new value or choose a saved key to clear");
      return;
    }

    setSavingKeys(true);
    try {
      const response = await invokeOrganizationManagement<Pick<SettingsPayload, "api_key_status">>({
        action: "update_api_keys",
        api_keys: nextApiKeys,
        clear_keys: nextClearKeys,
      });

      setApiKeyStatus(response.api_key_status || {});
      setApiKeys(emptyApiKeys);
      setClearKeys({});
      setShowKeys({});
      toast.success("Organization API keys updated");
    } catch (error: any) {
      toast.error(error.message || "Failed to save API keys");
    } finally {
      setSavingKeys(false);
    }
  }

  function toggleShowKey(key: OrgApiKeyField) {
    setShowKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function toggleClearKey(key: OrgApiKeyField) {
    setClearKeys((prev) => ({ ...prev, [key]: !prev[key] }));
    setApiKeys((prev) => ({ ...prev, [key]: "" }));
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (platformOnly && !organization) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Platform Account</CardTitle>
          </div>
          <CardDescription>This account manages the platform and is not attached to a client organization.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>Use the Super Admin workspace to provision organizations, generate invite links, and manage plan access.</p>
          <p>If you want this account to operate inside a client org, add it as an organization member or accept an org invite.</p>
        </CardContent>
      </Card>
    );
  }

  if (!organization) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-muted-foreground">
          No organization membership was found for this account.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold">Organization Settings</h2>
          <p className="text-muted-foreground">Manage your organization branding, usage, and secure integrations.</p>
        </div>
        {roleLabel && <Badge variant="secondary">{roleLabel}</Badge>}
      </div>

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList className="flex-wrap h-auto gap-1">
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
              <CardDescription>Basic information for {organization.name}.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="org-name">Organization Name</Label>
                <Input id="org-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your Company Name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="org-slug">Organization Slug</Label>
                <Input id="org-slug" value={organization.slug} disabled className="bg-muted" />
              </div>
              <Button onClick={saveGeneral} disabled={savingGeneral}>
                {savingGeneral ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Save Changes
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="branding">
          <Card>
            <CardHeader>
              <CardTitle>Branding</CardTitle>
              <CardDescription>Customize how your organization appears across the product.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="logo-url">Logo URL</Label>
                <Input
                  id="logo-url"
                  value={logoUrl}
                  onChange={(event) => setLogoUrl(event.target.value)}
                  placeholder="https://example.com/logo.png"
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="primary-color">Primary Color</Label>
                  <div className="flex gap-2">
                    <Input
                      id="primary-color"
                      type="color"
                      value={primaryColor}
                      onChange={(event) => setPrimaryColor(event.target.value)}
                      className="h-10 w-12 p-1"
                    />
                    <Input value={primaryColor} onChange={(event) => setPrimaryColor(event.target.value)} placeholder="#3B82F6" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="secondary-color">Secondary Color</Label>
                  <div className="flex gap-2">
                    <Input
                      id="secondary-color"
                      type="color"
                      value={secondaryColor}
                      onChange={(event) => setSecondaryColor(event.target.value)}
                      className="h-10 w-12 p-1"
                    />
                    <Input value={secondaryColor} onChange={(event) => setSecondaryColor(event.target.value)} placeholder="#1E40AF" />
                  </div>
                </div>
              </div>
              <Button onClick={saveGeneral} disabled={savingGeneral}>
                {savingGeneral ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Save Branding
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="api-keys">
          <Card>
            <CardHeader>
              <CardTitle>API Keys</CardTitle>
              <CardDescription>Stored secrets never round-trip back to the browser. Enter a new value only when replacing or adding a credential.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {apiSections.map((section) => (
                <div key={section.title} className="space-y-4 rounded-lg border p-4">
                  <div>
                    <h4 className="font-medium">{section.title}</h4>
                    <p className="text-sm text-muted-foreground">{section.description}</p>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {section.fields.map((field) => {
                      const configured = !!apiKeyStatus[field.key];
                      const markedForClear = !!clearKeys[field.key];
                      const currentValue = apiKeys[field.key];

                      return (
                        <div key={field.key} className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor={field.key}>{field.label}</Label>
                            <div className="flex items-center gap-2">
                              <Badge variant={configured && !markedForClear ? "secondary" : "outline"}>
                                {markedForClear ? "Will clear" : configured ? "Configured" : "Not set"}
                              </Badge>
                              {configured && (
                                <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={() => toggleClearKey(field.key)}>
                                  {markedForClear ? "Keep" : "Clear"}
                                </Button>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Input
                              id={field.key}
                              type={field.secret && !showKeys[field.key] ? "password" : "text"}
                              value={currentValue}
                              onChange={(event) => {
                                const nextValue = event.target.value;
                                setClearKeys((prev) => ({ ...prev, [field.key]: false }));
                                setApiKeys((prev) => ({ ...prev, [field.key]: nextValue }));
                              }}
                              placeholder={markedForClear ? "This key will be removed when you save" : configured ? "Configured — enter a new value to replace" : field.placeholder}
                            />
                            {field.secret && (
                              <Button type="button" variant="outline" size="icon" onClick={() => toggleShowKey(field.key)}>
                                {showKeys[field.key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              <Button onClick={saveApiKeys} disabled={savingKeys}>
                {savingKeys ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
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
                Current plan: <span className="font-medium capitalize">{organization.subscription_tier}</span>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">Users</p>
                  <p className="text-2xl font-bold">{formatLimit(organization.max_users)}</p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">Leads</p>
                  <p className="text-2xl font-bold">{formatLimit(organization.max_leads)}</p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">Calls This Month</p>
                  <p className="text-2xl font-bold">{formatUsage(organization.current_month_calls, organization.max_calls_per_month)}</p>
                  {organization.max_calls_per_month !== -1 && (
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${getUsageWidth(organization.current_month_calls, organization.max_calls_per_month)}%` }}
                      />
                    </div>
                  )}
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">SMS This Month</p>
                  <p className="text-2xl font-bold">{formatUsage(organization.current_month_sms, organization.max_sms_per_month)}</p>
                  {organization.max_sms_per_month !== -1 && (
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${getUsageWidth(organization.current_month_sms, organization.max_sms_per_month)}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
