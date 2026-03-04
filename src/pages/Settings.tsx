import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { User, Shield, Bot, Calendar, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

const Settings = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [fullName, setFullName] = useState("");
  const [saving, setSaving] = useState(false);
  const [gcalConnected, setGcalConnected] = useState<boolean | null>(null);
  const [gcalLoading, setGcalLoading] = useState(false);
  const [gcalConnectedAt, setGcalConnectedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .single()
      .then(({ data }) => {
        if (data?.full_name) setFullName(data.full_name);
      });
    checkGcalStatus();
  }, [user]);

  // Handle OAuth callback
  useEffect(() => {
    const code = searchParams.get("code");
    if (code && user) {
      exchangeGoogleCode(code);
      // Clean URL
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
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", user.id);

    if (error) {
      toast.error("Failed to update profile");
    } else {
      toast.success("Profile updated");
    }
    setSaving(false);
  };

  return (
    <DashboardLayout title="Settings" subtitle="Manage your account and integrations">
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-2xl space-y-6">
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
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                />
              </div>
              <Button onClick={handleSaveProfile} disabled={saving}>
                {saving ? "Saving..." : "Save Profile"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                <CardTitle className="text-lg">Google Calendar</CardTitle>
              </div>
              <CardDescription>
                Sync your calendar to automatically block booked time slots and push new appointments to Google Calendar.
              </CardDescription>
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
                    {gcalConnectedAt && (
                      <span className="text-muted-foreground text-xs">
                        since {new Date(gcalConnectedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <div className="rounded-lg bg-accent/50 border border-border p-3 text-sm text-muted-foreground">
                    <ul className="space-y-1">
                      <li>• New bookings will be added to your Google Calendar</li>
                      <li>• Busy times from Google Calendar block availability</li>
                    </ul>
                  </div>
                  <Button variant="outline" size="sm" onClick={disconnectGoogleCalendar} disabled={gcalLoading}>
                    {gcalLoading ? <><Loader2 className="h-4 w-4 animate-spin mr-1" /> Disconnecting...</> : "Disconnect Google Calendar"}
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <XCircle className="h-4 w-4" />
                    <span>Not connected</span>
                  </div>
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
              <CardDescription>
                Retell AI is configured via secure backend secrets. Contact your admin to update API keys, Agent ID, or phone number.
              </CardDescription>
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

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" />
                <CardTitle className="text-lg">Security</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button variant="outline" onClick={() => navigate("/forgot-password")}>
                Change Password
              </Button>
              <Separator />
              <Button variant="destructive" onClick={signOut}>
                Sign Out
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Settings;
