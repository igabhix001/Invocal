import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSubAccount } from "@/hooks/useSubAccount";
import { supabase } from "@/integrations/supabase/client";
import { Paintbrush, Save, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface BrandingSettings {
  brand_name?: string;
  accent_color?: string;
  logo_url?: string;
  support_email?: string;
  custom_domain?: string;
}

export function WhiteLabelSettings() {
  const { activeSubAccount, isAgencyOwner } = useSubAccount();
  const [settings, setSettings] = useState<BrandingSettings>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (activeSubAccount?.settings) {
      const s = activeSubAccount.settings as Record<string, any>;
      setSettings({
        brand_name: s.brand_name || "",
        accent_color: s.accent_color || "#6366f1",
        logo_url: s.logo_url || "",
        support_email: s.support_email || "",
        custom_domain: s.custom_domain || "",
      });
    }
  }, [activeSubAccount]);

  const handleSave = async () => {
    if (!activeSubAccount) return;
    setSaving(true);
    const merged = { ...(activeSubAccount.settings || {}), ...settings };
    const { error } = await supabase
      .from("sub_accounts")
      .update({ settings: merged })
      .eq("id", activeSubAccount.id);
    if (error) toast.error("Failed to save branding");
    else toast.success("Branding saved");
    setSaving(false);
  };

  if (!activeSubAccount || !isAgencyOwner) return null;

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
          </div>
          <div className="space-y-2">
            <Label>Accent Color</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={settings.accent_color || "#6366f1"}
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
          </div>
          <div className="space-y-2">
            <Label>Logo URL</Label>
            <Input
              value={settings.logo_url || ""}
              onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })}
              placeholder="https://..."
            />
          </div>
          <div className="space-y-2">
            <Label>Support Email</Label>
            <Input
              type="email"
              value={settings.support_email || ""}
              onChange={(e) => setSettings({ ...settings, support_email: e.target.value })}
              placeholder="support@yourbrand.com"
            />
          </div>
        </div>
        <Button size="sm" onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
          Save Branding
        </Button>
      </CardContent>
    </Card>
  );
}
