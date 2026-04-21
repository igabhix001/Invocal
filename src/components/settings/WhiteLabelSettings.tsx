import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Paintbrush, Save, Loader2, RotateCcw, Eye, Upload } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { hexToHsl } from "@/hooks/useBranding";

const optionalUrl = z.string().url("Must be a valid URL").optional().or(z.literal(""));
const optionalHex = z.string().regex(/^#([0-9a-fA-F]{6})$/, "Must be a valid hex color (#RRGGBB)").optional().or(z.literal(""));

const brandingSchema = z.object({
  brand_name: z.string().max(60, "Brand name must be under 60 characters").optional().or(z.literal("")),
  accent_color: optionalHex,
  logo_url: optionalUrl,
  support_email: z.string().email("Must be a valid email").optional().or(z.literal("")),
  login_bg_color: optionalHex,
  terms_url: optionalUrl,
  privacy_url: optionalUrl,
  docs_url: optionalUrl,
  custom_domain: z.string().regex(/^[a-z0-9][a-z0-9.\-]*\.[a-z]{2,}$/i, "Must be a valid domain (e.g. app.yourbrand.com)").optional().or(z.literal("")),
});

interface BrandingSettings {
  brand_name?: string;
  accent_color?: string;
  secondary_color?: string;
  border_radius?: string;
  logo_url?: string;
  logo_dark_url?: string;
  support_email?: string;
  font_family?: string;
  sidebar_tint?: boolean;
  login_bg_color?: string;
  terms_url?: string;
  privacy_url?: string;
  docs_url?: string;
  custom_domain?: string;
}

const FONT_OPTIONS = ["System", "Poppins", "Roboto", "Montserrat", "Raleway", "Open Sans", "Lato"];
const RADIUS_OPTIONS = ["0rem", "0.25rem", "0.5rem", "0.75rem", "1rem", "1.5rem"];

export function WhiteLabelSettings() {
  const { user } = useAuth();
  const [organization, setOrganization] = useState<{ id: string; name: string; settings: Record<string, any> | null } | null>(null);
  const [settings, setSettings] = useState<BrandingSettings>({});
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);

  // Fetch user's organization
  useEffect(() => {
    if (!user) {
      setOrganization(null);
      setLoading(false);
      return;
    }

    const fetchOrg = async () => {
      setLoading(true);
      const { data: membership } = await supabase
        .from("organization_members")
        .select("org_id, organizations(id, name, settings, primary_color, secondary_color, logo_url)")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();

      if (membership?.organizations) {
        const org = membership.organizations as any;
        setOrganization({ id: org.id, name: org.name, settings: org.settings });
        const s = org.settings || {};
        setSettings({
          brand_name: s.brand_name || org.name || "",
          accent_color: s.accent_color || org.primary_color || "#6366f1",
          secondary_color: s.secondary_color || org.secondary_color || "",
          border_radius: s.border_radius || "",
          logo_url: s.logo_url || org.logo_url || "",
          logo_dark_url: s.logo_dark_url || "",
          support_email: s.support_email || "",
          font_family: s.font_family || "System",
          sidebar_tint: !!s.sidebar_tint,
          login_bg_color: s.login_bg_color || "",
          terms_url: s.terms_url || "",
          privacy_url: s.privacy_url || "",
          docs_url: s.docs_url || "",
          custom_domain: s.custom_domain || "",
        });
      }
      setLoading(false);
    };

    fetchOrg();
  }, [user]);

  const validate = (): boolean => {
    const result = brandingSchema.safeParse({
      brand_name: settings.brand_name || undefined,
      accent_color: settings.accent_color || undefined,
      logo_url: settings.logo_url || undefined,
      support_email: settings.support_email || undefined,
      login_bg_color: settings.login_bg_color || undefined,
      terms_url: settings.terms_url || undefined,
      privacy_url: settings.privacy_url || undefined,
      docs_url: settings.docs_url || undefined,
      custom_domain: settings.custom_domain || undefined,
    });
    if (result.success) {
      setErrors({});
      return true;
    }
    const newErrors: Record<string, string> = {};
    result.error.issues.forEach((issue) => {
      const key = issue.path[0] as string;
      newErrors[key] = issue.message;
    });
    setErrors(newErrors);
    return false;
  };

  const handleSave = async () => {
    if (!organization) return;
    if (!validate()) {
      toast.error("Please fix validation errors before saving");
      return;
    }
    setSaving(true);
    const sanitized = { ...settings };
    if (sanitized.logo_url && !/^https?:\/\//i.test(sanitized.logo_url)) {
      toast.error("Logo URL must start with http:// or https://");
      setSaving(false);
      return;
    }
    const merged = { ...(organization.settings || {}), ...sanitized };
    const { error } = await supabase
      .from("organizations")
      .update({ settings: merged })
      .eq("id", organization.id);
    if (error) {
      toast.error("Failed to save branding");
    } else {
      toast.success("Branding saved");
    }
    setSaving(false);
  };

  const handleReset = async () => {
    if (!organization) return;
    const defaultSettings: BrandingSettings = {
      brand_name: "", accent_color: "", secondary_color: "", border_radius: "",
      logo_url: "", logo_dark_url: "", support_email: "",
      font_family: "System", sidebar_tint: false, login_bg_color: "",
      terms_url: "", privacy_url: "", docs_url: "", custom_domain: "",
    };
    setSettings(defaultSettings);
    const currentSettings = (organization.settings || {}) as Record<string, any>;
    const { brand_name, accent_color, secondary_color, border_radius, logo_url, logo_dark_url, support_email, font_family, sidebar_tint, login_bg_color, terms_url, privacy_url, docs_url, custom_domain, ...rest } = currentSettings;
    const { error } = await supabase
      .from("organizations")
      .update({ settings: rest })
      .eq("id", organization.id);
    if (error) {
      toast.error("Failed to reset branding");
    } else {
      toast.success("Branding reset to defaults");
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm text-muted-foreground">Loading branding settings...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!organization) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Paintbrush className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-base">White-Label Branding</CardTitle>
              <CardDescription>Organization membership required to configure branding.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            You need to be a member of an organization to customize branding settings.
            Contact your administrator for access.
          </p>
        </CardContent>
      </Card>
    );
  }

  const previewAccent = settings.accent_color && /^#[0-9a-fA-F]{6}$/.test(settings.accent_color)
    ? settings.accent_color
    : "#6366f1";

  const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Paintbrush className="h-5 w-5 text-primary" />
          <div>
            <CardTitle className="text-base">White-Label Branding</CardTitle>
            <CardDescription>Customize branding for {organization.name}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Core Branding */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Brand Name" error={errors.brand_name}>
            <Input
              value={settings.brand_name || ""}
              onChange={(e) => setSettings({ ...settings, brand_name: e.target.value })}
              placeholder="Your Brand"
            />
          </Field>
          <Field label="Accent Color" error={errors.accent_color}>
            <div className="flex gap-2">
              <Input type="color" value={previewAccent} onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })} className="w-12 h-9 p-1 cursor-pointer" />
              <Input value={settings.accent_color || "#6366f1"} onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })} placeholder="#6366f1" className="flex-1" />
            </div>
          </Field>
          <Field label="Logo" error={errors.logo_url}>
            <div className="flex gap-2 items-end">
              <Input value={settings.logo_url || ""} onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })} placeholder="https://... or upload" className="flex-1" />
              <label className="cursor-pointer">
                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file || !organization) return;
                  setUploading(true);
                  const ext = file.name.split(".").pop();
                  const path = `${organization.id}/logo.${ext}`;
                  const { error: upErr } = await supabase.storage.from("brand-assets").upload(path, file, { upsert: true });
                  if (upErr) { toast.error("Upload failed: " + upErr.message); }
                  else {
                    const { data: pub } = supabase.storage.from("brand-assets").getPublicUrl(path);
                    setSettings({ ...settings, logo_url: pub.publicUrl });
                    toast.success("Logo uploaded");
                  }
                  setUploading(false);
                }} />
                <Button variant="outline" size="sm" type="button" asChild disabled={uploading}>
                  <span>{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}</span>
                </Button>
              </label>
            </div>
          </Field>
          <Field label="Dark Mode Logo">
            <div className="flex gap-2 items-end">
              <Input value={settings.logo_dark_url || ""} onChange={(e) => setSettings({ ...settings, logo_dark_url: e.target.value })} placeholder="https://... (optional dark variant)" className="flex-1" />
              <label className="cursor-pointer">
                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file || !organization) return;
                  setUploading(true);
                  const ext = file.name.split(".").pop();
                  const path = `${organization.id}/logo-dark.${ext}`;
                  const { error: upErr } = await supabase.storage.from("brand-assets").upload(path, file, { upsert: true });
                  if (upErr) { toast.error("Upload failed: " + upErr.message); }
                  else {
                    const { data: pub } = supabase.storage.from("brand-assets").getPublicUrl(path);
                    setSettings({ ...settings, logo_dark_url: pub.publicUrl });
                    toast.success("Dark logo uploaded");
                  }
                  setUploading(false);
                }} />
                <Button variant="outline" size="sm" type="button" asChild disabled={uploading}>
                  <span>{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}</span>
                </Button>
              </label>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Optional logo for dark mode. Falls back to the main logo if not set.</p>
          </Field>
          <Field label="Support Email" error={errors.support_email}>
            <Input type="email" value={settings.support_email || ""} onChange={(e) => setSettings({ ...settings, support_email: e.target.value })} placeholder="support@yourbrand.com" />
          </Field>
        </div>

        {/* Theme & Appearance */}
        <div>
          <h4 className="text-sm font-medium mb-3">Theme & Appearance</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Font Family">
              <Select value={settings.font_family || "System"} onValueChange={(v) => setSettings({ ...settings, font_family: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FONT_OPTIONS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Secondary Color">
              <div className="flex gap-2">
                <Input type="color" value={settings.secondary_color || "#1e1b4b"} onChange={(e) => setSettings({ ...settings, secondary_color: e.target.value })} className="w-12 h-9 p-1 cursor-pointer" />
                <Input value={settings.secondary_color || ""} onChange={(e) => setSettings({ ...settings, secondary_color: e.target.value })} placeholder="#1e1b4b (optional)" className="flex-1" />
              </div>
            </Field>
            <Field label="Border Radius">
              <Select value={settings.border_radius || "default"} onValueChange={(v) => setSettings({ ...settings, border_radius: v === "default" ? "" : v })}>
                <SelectTrigger><SelectValue placeholder="Default" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Default</SelectItem>
                  {RADIUS_OPTIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Login Background Color" error={errors.login_bg_color}>
              <div className="flex gap-2">
                <Input type="color" value={settings.login_bg_color || "#09090b"} onChange={(e) => setSettings({ ...settings, login_bg_color: e.target.value })} className="w-12 h-9 p-1 cursor-pointer" />
                <Input value={settings.login_bg_color || ""} onChange={(e) => setSettings({ ...settings, login_bg_color: e.target.value })} placeholder="#09090b" className="flex-1" />
              </div>
            </Field>
            <div className="flex items-center justify-between sm:col-span-2">
              <div>
                <Label>Sidebar Brand Tint</Label>
                <p className="text-xs text-muted-foreground">Tint sidebar background with accent color</p>
              </div>
              <Switch checked={!!settings.sidebar_tint} onCheckedChange={(v) => setSettings({ ...settings, sidebar_tint: v })} />
            </div>
          </div>
        </div>

        {/* Links */}
        <div>
          <h4 className="text-sm font-medium mb-3">Legal & Help Links</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Terms of Service URL" error={errors.terms_url}>
              <Input value={settings.terms_url || ""} onChange={(e) => setSettings({ ...settings, terms_url: e.target.value })} placeholder="https://yourbrand.com/terms" />
            </Field>
            <Field label="Privacy Policy URL" error={errors.privacy_url}>
              <Input value={settings.privacy_url || ""} onChange={(e) => setSettings({ ...settings, privacy_url: e.target.value })} placeholder="https://yourbrand.com/privacy" />
            </Field>
            <Field label="Help / Docs URL" error={errors.docs_url}>
              <Input value={settings.docs_url || ""} onChange={(e) => setSettings({ ...settings, docs_url: e.target.value })} placeholder="https://docs.yourbrand.com" />
            </Field>
          </div>
        </div>

        {/* Custom Domain */}
        <div>
          <h4 className="text-sm font-medium mb-3">Custom Domain</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Custom Domain" error={errors.custom_domain}>
              <Input value={settings.custom_domain || ""} onChange={(e) => setSettings({ ...settings, custom_domain: e.target.value.toLowerCase() })} placeholder="app.yourbrand.com" />
              <p className="text-xs text-muted-foreground mt-1">
                When users visit this domain, the login page will auto-apply your branding. Configure DNS separately in project settings.
              </p>
            </Field>
          </div>
        </div>

        {/* Preview */}
        <Button variant="outline" size="sm" onClick={() => setShowPreview(!showPreview)}>
          <Eye className="h-4 w-4 mr-1" />
          {showPreview ? "Hide Preview" : "Show Preview"}
        </Button>

        {showPreview && (
          <Card className="border-dashed">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground mb-3">Live Preview</p>
              <div className="flex items-center gap-3 mb-3">
                {settings.logo_url ? (
                  <img src={settings.logo_url} alt="Logo preview" className="h-10 w-10 rounded-lg object-contain bg-muted" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                ) : (
                  <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center text-xs text-muted-foreground">Logo</div>
                )}
                <span className="font-semibold text-lg" style={{ fontFamily: settings.font_family && settings.font_family !== "System" ? `"${settings.font_family}", sans-serif` : undefined }}>
                  {settings.brand_name || "Your Brand"}
                </span>
              </div>
              <div className="flex gap-2 items-center">
                <div className="h-8 px-4 rounded-md text-white text-sm flex items-center font-medium" style={{ backgroundColor: previewAccent }}>Primary Button</div>
                <div className="h-2 w-16 rounded-full" style={{ backgroundColor: previewAccent }} />
              </div>
              {settings.support_email && <p className="text-xs text-muted-foreground mt-3">Support: {settings.support_email}</p>}
              {(settings.terms_url || settings.privacy_url) && (
                <div className="flex gap-3 text-xs text-muted-foreground mt-2">
                  {settings.terms_url && <span>Terms</span>}
                  {settings.privacy_url && <span>Privacy</span>}
                  {settings.docs_url && <span>Help</span>}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <div className="flex gap-2">
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
            Save Branding
          </Button>
          <Button size="sm" variant="outline" onClick={handleReset}>
            <RotateCcw className="h-4 w-4 mr-1" />
            Reset to Defaults
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
