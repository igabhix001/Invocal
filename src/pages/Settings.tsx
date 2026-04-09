import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { User, Shield, Bot, Calendar, CheckCircle, XCircle, Loader2, Bell, Webhook, Paintbrush, Building2, Key } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { NotificationSettings } from "@/components/settings/NotificationSettings";
import { WebhookSettings } from "@/components/settings/WebhookSettings";
import { WhiteLabelSettings } from "@/components/settings/WhiteLabelSettings";
import { OrganizationSettings } from "@/components/OrganizationSettings";
import { useAdmin } from "@/hooks/useAdmin";
import { useSubAccount } from "@/hooks/useSubAccount";

const Settings = () => {
  const { user, signOut } = useAuth();
  const { isAdmin } = useAdmin();
  const { isAgencyOwner } = useSubAccount();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [fullName, setFullName] = useState("");
  const [saving, setSaving] = useState(false);
  const [gcalConnected, setGcalConnected] = useState<boolean | null>(null);
  const [gcalLoading, setGcalLoading] = useState(false);
  const [gcalConnectedAt, setGcalConnectedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("full_name").eq("id", user.id).single().then(({ data }) => {
      if (data?.full_name) setFullName(data.full_name);
    });
    checkGcalStatus();
  }, [user]);

  useEffect(() => {
    const code = searchParams.get("code");
    if (code && user) {
      exchangeGoogleCode(code);
      searchParams.delete("code");
      searchParams.delete("scope");
      searchParams.delete("state");
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, user]);

  const checkGcalStatus = async () => {
    if (!user) return;
    const { data: session } = await supabase.auth.getSession();
    const res = await supabase.functions.invoke("google-calendar-sync", {
      body: { action: "status" },
      headers: { Authorization: `Bearer ${session.session?.access_token}` },
    });
    if (res.data) {
      setGcalConnected(res.data.connected);
      setGcalConnectedAt(res.data.connected_at);
    }
  };

  const connectGoogleCalendar = async () => {
    if (!user) return;
    setGcalLoading(true);
    const { data: session } = await supabase.auth.getSession();
    const redirectUri = `${window.location.origin}/settings`;
    const res = await supabase.functions.invoke("google-calendar-sync", {
      body: { action: "get_auth_url", redirect_uri: redirectUri },
      headers: { Authorization: `Bearer ${session.session?.access_token}` },
    });
    setGcalLoading(false);
    if (res.data?.url) {
      window.location.href = res.data.url;
    } else {
      toast.error("Failed to start Google Calendar connection");
    }
  };

  const exchangeGoogleCode = async (code: string) => {
    setGcalLoading(true);
    const { data: session } = await supabase.auth.getSession();
    const redirectUri = `${window.location.origin}/settings`;
    const res = await supabase.functions.invoke("google-calendar-sync", {
      body: { action: "exchange_code", code, redirect_uri: redirectUri },
      headers: { Authorization: `Bearer ${session.session?.access_token}` },
    });
    setGcalLoading(false);
    if (res.data?.success) {
      toast.success("Google Calendar connected!");
      setGcalConnected(true);
      checkGcalStatus();
    } else {
      toast.error("Failed to connect Google Calendar");
    }
  };

  const disconnectGoogleCalendar = async () => {
    if (!user) return;
    setGcalLoading(true);
    const { data: session } = await supabase.auth.getSession();
    await supabase.functions.invoke("google-calendar-sync", {
      body: { action: "disconnect" },
      headers: { Authorization: `Bearer ${session.session?.access_token}` },
    });
    setGcalLoading(false);
    setGcalConnected(false);
    setGcalConnectedAt(null);
    toast.success("Google Calendar disconnected");
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ full_name: fullName }).eq("id", user.id);
    if (error) toast.error("Failed to update profile");
    else toast.success("Profile updated");
    setSaving(false);
  };

  return (
    <DashboardLayout title="Settings" subtitle="Manage your account, notifications, and integrations">
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-2xl space-y-6">
          <Tabs defaultValue="profile">
            <TabsList className="flex-wrap h-auto gap-1">
              <TabsTrigger value="profile"><User className="h-3.5 w-3.5 mr-1" />Profile</TabsTrigger>
              <TabsTrigger value="organization"><Building2 className="h-3.5 w-3.5 mr-1" />Organization</TabsTrigger>
              <TabsTrigger value="notifications"><Bell className="h-3.5 w-3.5 mr-1" />Notifications</TabsTrigger>
              <TabsTrigger value="integrations"><Bot className="h-3.5 w-3.5 mr-1" />Integrations</TabsTrigger>
              {isAdmin && <TabsTrigger value="webhooks"><Webhook className="h-3.5 w-3.5 mr-1" />Webhooks</TabsTrigger>}
              <TabsTrigger value="whitelabel"><Paintbrush className="h-3.5 w-3.5 mr-1" />White-Label</TabsTrigger>
            </TabsList>

            <TabsContent value="profile" className="space-y-6 mt-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <User className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Profile</CardTitle>
                  </div>
                  <CardDescription>Your account information</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input value={user?.email || ""} disabled className="bg-muted" />
                  </div>
                  <div className="space-y-2">
                    <Label>Full Name</Label>
                    <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" />
                  </div>
                  <Button onClick={handleSaveProfile} disabled={saving}>
                    {saving ? "Saving..." : "Save Profile"}
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Security</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button variant="outline" onClick={() => navigate("/forgot-password")}>Change Password</Button>
                  <Separator />
                  <Button variant="destructive" onClick={signOut}>Sign Out</Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="organization" className="mt-4">
              <div className="max-w-4xl">
                <OrganizationSettings />
              </div>
            </TabsContent>

            <TabsContent value="notifications" className="mt-4">
              <NotificationSettings />
            </TabsContent>

            <TabsContent value="integrations" className="space-y-6 mt-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">Google Calendar</CardTitle>
                  </div>
                  <CardDescription>Sync your calendar to block booked time slots and push appointments.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {gcalConnected === null ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" /> Checking connection...
                    </div>
                  ) : gcalConnected ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-sm text-primary">
                        <CheckCircle className="h-4 w-4" />
                        <span className="font-medium">Connected</span>
                        {gcalConnectedAt && <span className="text-muted-foreground text-xs">since {new Date(gcalConnectedAt).toLocaleDateString()}</span>}
                      </div>
                      <Button variant="outline" size="sm" onClick={disconnectGoogleCalendar} disabled={gcalLoading}>
                        {gcalLoading ? <><Loader2 className="h-4 w-4 animate-spin mr-1" /> Disconnecting...</> : "Disconnect"}
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground"><XCircle className="h-4 w-4" /><span>Not connected</span></div>
                      <Button onClick={connectGoogleCalendar} disabled={gcalLoading} className="gap-2">
                        {gcalLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calendar className="h-4 w-4" />}
                        Connect Google Calendar
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Bot className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">AI Calling</CardTitle>
                  </div>
                  <CardDescription>Retell AI is configured via secure backend secrets.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg bg-accent/50 border border-border p-4 text-sm text-muted-foreground">
                    <p className="font-medium text-foreground mb-1">Current Configuration</p>
                    <ul className="space-y-1">
                      <li>• <span className="font-mono text-xs">RETELL_API_KEY</span> — Configured ✓</li>
                      <li>• <span className="font-mono text-xs">RETELL_AGENT_ID</span> — Required for calls</li>
                      <li>• <span className="font-mono text-xs">RETELL_FROM_NUMBER</span> — Required for calls</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {isAdmin && (
              <TabsContent value="webhooks" className="mt-4">
                <WebhookSettings />
              </TabsContent>
            )}

            <TabsContent value="whitelabel" className="mt-4">
              <WhiteLabelSettings />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Settings;
