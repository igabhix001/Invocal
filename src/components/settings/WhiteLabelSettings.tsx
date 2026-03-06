import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSubAccount } from "@/hooks/useSubAccount";
import { supabase } from "@/integrations/supabase/client";
import { Paintbrush, Save, Loader2, RotateCcw, Eye, Upload } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { hexToHsl } from "@/hooks/useBranding";

const brandingSchema = z.object({
  brand_name: z.string().max(60, "Brand name must be under 60 characters").optional().or(z.literal("")),
  accent_color: z.string().regex(/^#([0-9a-fA-F]{6})$/, "Must be a valid hex color (#RRGGBB)").optional().or(z.literal("")),
  logo_url: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  support_email: z.string().email("Must be a valid email").optional().or(z.literal("")),
});

interface BrandingSettings {
  brand_name?: string;
  accent_color?: string;
  logo_url?: string;
  support_email?: string;
}

export function WhiteLabelSettings() {
  const { activeSubAccount, isAgencyOwner } = useSubAccount();
  const [settings, setSettings] = useState<BrandingSettings>({});
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (activeSubAccount?.settings) {
      const s = activeSubAccount.settings as Record<string, any>;
      setSettings({
        brand_name: s.brand_name || "",
        accent_color: s.accent_color || "#6366f1",
        logo_url: s.logo_url || "",
        support_email: s.support_email || "",
      });
    }
  }, [activeSubAccount]);

  const validate = (): boolean => {
    const result = brandingSchema.safeParse({
      brand_name: settings.brand_name || undefined,
      accent_color: settings.accent_color || undefined,
      logo_url: settings.logo_url || undefined,
      support_email: settings.support_email || undefined,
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
    if (!activeSubAccount) return;
    if (!validate()) {
      toast.error("Please fix validation errors before saving");
      return;
    }
    setSaving(true);
    // Sanitize logo_url: only allow http(s) URLs
    const sanitized = { ...settings };
    if (sanitized.logo_url && !/^https?:\/\//i.test(sanitized.logo_url)) {
      toast.error("Logo URL must start with http:// or https://");
      setSaving(false);
      return;
    }
    const merged = { ...(activeSubAccount.settings || {}), ...sanitized };
    const { error } = await supabase
      .from("sub_accounts")
      .update({ settings: merged })
      .eq("id", activeSubAccount.id);
    if (error) {
      toast.error("Failed to save branding");
    } else {
      toast.success("Branding saved");
      // Audit log
      supabase.from("audit_logs").insert({
        action: "branding_updated",
        target: activeSubAccount.id,
        user_id: (await supabase.auth.getUser()).data.user?.id || null,
      }).then(() => {});
    }
    setSaving(false);
  };

  const handleReset = async () => {
    if (!activeSubAccount) return;
    const defaults = { brand_name: "", accent_color: "", logo_url: "", support_email: "" };
    setSettings(defaults);
    const currentSettings = (activeSubAccount.settings || {}) as Record<string, any>;
    const { brand_name, accent_color, logo_url, support_email, ...rest } = currentSettings;
    const { error } = await supabase
      .from("sub_accounts")
      .update({ settings: rest })
      .eq("id", activeSubAccount.id);
    if (error) {
      toast.error("Failed to reset branding");
    } else {
      toast.success("Branding reset to defaults");
      supabase.from("audit_logs").insert({
        action: "branding_reset",
        target: activeSubAccount.id,
        user_id: (await supabase.auth.getUser()).data.user?.id || null,
      }).then(() => {});
    }
  };

  if (!activeSubAccount || !isAgencyOwner) return null;

  const previewAccent = settings.accent_color && /^#[0-9a-fA-F]{6}$/.test(settings.accent_color)
    ? settings.accent_color
    : "#6366f1";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Paintbrush className="h-5 w-5 text-primary" />
          <div>
            <CardTitle className="text-base">White-Label Branding</CardTitle>
            <CardDescription>Customize branding for {activeSubAccount.name}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Brand Name</Label>
            <Input
              value={settings.brand_name || ""}
              onChange={(e) => setSettings({ ...settings, brand_name: e.target.value })}
              placeholder="Your Brand"
            />
            {errors.brand_name && <p className="text-xs text-destructive">{errors.brand_name}</p>}
          </div>
          <div className="space-y-2">
            <Label>Accent Color</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={previewAccent}
                onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })}
                className="w-12 h-9 p-1 cursor-pointer"
              />
              <Input
                value={settings.accent_color || "#6366f1"}
                onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })}
                placeholder="#6366f1"
                className="flex-1"
              />
            </div>
            {errors.accent_color && <p className="text-xs text-destructive">{errors.accent_color}</p>}
          </div>
          <div className="space-y-2">
            <Label>Logo</Label>
            <div className="flex gap-2 items-end">
              <Input
                value={settings.logo_url || ""}
                onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })}
                placeholder="https://... or upload below"
                className="flex-1"
              />
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file || !activeSubAccount) return;
                    setUploading(true);
                    const ext = file.name.split(".").pop();
                    const path = `${activeSubAccount.id}/logo.${ext}`;
                    const { error: upErr } = await supabase.storage
                      .from("brand-assets")
                      .upload(path, file, { upsert: true });
                    if (upErr) {
                      toast.error("Upload failed: " + upErr.message);
                    } else {
                      const { data: pub } = supabase.storage.from("brand-assets").getPublicUrl(path);
                      setSettings({ ...settings, logo_url: pub.publicUrl });
                      toast.success("Logo uploaded");
                    }
                    setUploading(false);
                  }}
                />
                <Button variant="outline" size="sm" type="button" asChild disabled={uploading}>
                  <span>
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  </span>
                </Button>
              </label>
            </div>
            {errors.logo_url && <p className="text-xs text-destructive">{errors.logo_url}</p>}
          </div>
          <div className="space-y-2">
            <Label>Support Email</Label>
            <Input
              type="email"
              value={settings.support_email || ""}
              onChange={(e) => setSettings({ ...settings, support_email: e.target.value })}
              placeholder="support@yourbrand.com"
            />
            {errors.support_email && <p className="text-xs text-destructive">{errors.support_email}</p>}
          </div>
        </div>

        {/* Live Preview */}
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
                  <img
                    src={settings.logo_url}
                    alt="Logo preview"
                    className="h-10 w-10 rounded-lg object-contain bg-muted"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                ) : (
                  <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center text-xs text-muted-foreground">Logo</div>
                )}
                <span className="font-semibold text-lg">{settings.brand_name || "Your Brand"}</span>
              </div>
              <div className="flex gap-2 items-center">
                <div
                  className="h-8 px-4 rounded-md text-white text-sm flex items-center font-medium"
                  style={{ backgroundColor: previewAccent }}
                >
                  Primary Button
                </div>
                <div
                  className="h-2 w-16 rounded-full"
                  style={{ backgroundColor: previewAccent }}
                />
              </div>
              {settings.support_email && (
                <p className="text-xs text-muted-foreground mt-3">Support: {settings.support_email}</p>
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
