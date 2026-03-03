import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/hooks/useAdmin";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  ArrowLeft, Users, Phone, PhoneCall, Settings, Shield, Trash2, UserPlus, Search,
  BarChart3, TrendingUp,
} from "lucide-react";

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdmin();
  const { user } = useAuth();

  const [users, setUsers] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [calls, setCalls] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchUsers, setSearchUsers] = useState("");
  const [searchLeads, setSearchLeads] = useState("");

  useEffect(() => {
    if (adminLoading) return;
    if (!isAdmin) {
      toast.error("Access denied. Admin role required.");
      navigate("/");
      return;
    }
    fetchAll();
  }, [isAdmin, adminLoading, navigate]);

  const fetchAll = async () => {
    const [profilesRes, leadsRes, callsRes, rolesRes] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("leads").select("*").order("created_at", { ascending: false }),
      supabase.from("calls").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("*"),
    ]);

    setUsers(profilesRes.data || []);
    setLeads(leadsRes.data || []);
    setCalls(callsRes.data || []);
    setRoles(rolesRes.data || []);
    setLoading(false);
  };

  const getUserRole = (userId: string) => {
    const role = roles.find((r) => r.user_id === userId);
    return role?.role || "user";
  };

  const handleSetRole = async (userId: string, role: string) => {
    // Remove existing role
    await supabase.from("user_roles").delete().eq("user_id", userId);

    if (role !== "user") {
      const { error } = await supabase.from("user_roles").insert({
        user_id: userId,
        role: role as any,
      });
      if (error) {
        toast.error("Failed to set role");
        return;
      }
    }

    toast.success(`Role updated to ${role}`);
    fetchAll();
  };

  if (adminLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAdmin) return null;

  // Stats
  const totalLeads = leads.length;
  const totalCalls = calls.length;
  const totalUsers = users.length;
  const calledLeads = leads.filter((l) => l.status === "Called").length;
  const reachedLeads = leads.filter((l) => l.reached === "Yes").length;
  const interestedLeads = leads.filter((l) => l.interested === "Yes").length;
  const totalDuration = calls.reduce((sum, c) => sum + (c.duration_seconds || 0), 0);

  const filteredUsers = users.filter((u) =>
    !searchUsers || (u.full_name || "").toLowerCase().includes(searchUsers.toLowerCase())
  );

  const filteredLeads = leads.filter((l) =>
    !searchLeads ||
    `${l.first_name} ${l.last_name} ${l.phone} ${l.reason}`.toLowerCase().includes(searchLeads.toLowerCase())
  );

  // Leads per user
  const leadsPerUser: Record<string, number> = {};
  leads.forEach((l) => {
    leadsPerUser[l.user_id] = (leadsPerUser[l.user_id] || 0) + 1;
  });

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold font-display flex items-center gap-2">
              <Shield className="h-6 w-6 text-primary" />
              Admin Dashboard
            </h1>
            <p className="text-sm text-muted-foreground">Manage users, leads, and system settings</p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total Users", value: totalUsers, icon: Users },
            { label: "Total Leads", value: totalLeads, icon: Phone },
            { label: "Total Calls", value: totalCalls, icon: PhoneCall },
            { label: "Call Minutes", value: Math.round(totalDuration / 60), icon: TrendingUp },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-4 text-center">
                <s.icon className="h-5 w-5 text-primary mx-auto mb-2" />
                <p className="text-2xl font-bold font-display">{s.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Conversion funnel */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" /> Platform Conversion Funnel
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              {[
                { label: "Leads", value: totalLeads, pct: "100%" },
                { label: "Called", value: calledLeads, pct: totalLeads > 0 ? `${Math.round((calledLeads / totalLeads) * 100)}%` : "0%" },
                { label: "Reached", value: reachedLeads, pct: calledLeads > 0 ? `${Math.round((reachedLeads / calledLeads) * 100)}%` : "0%" },
                { label: "Interested", value: interestedLeads, pct: reachedLeads > 0 ? `${Math.round((interestedLeads / reachedLeads) * 100)}%` : "0%" },
              ].map((step, i) => (
                <div key={step.label} className="flex-1 text-center">
                  <div className="h-2 rounded-full bg-primary/20 mb-2">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: step.pct }}
                    />
                  </div>
                  <p className="text-lg font-bold">{step.value}</p>
                  <p className="text-xs text-muted-foreground">{step.label}</p>
                  <p className="text-xs text-primary font-medium">{step.pct}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Quick actions */}
        <div className="flex gap-3 mb-8">
          <Button variant="outline" onClick={() => navigate("/admin/scripts")}>
            <Settings className="h-4 w-4 mr-2" /> Manage Call Scripts
          </Button>
        </div>

        <Tabs defaultValue="users">
          <TabsList className="mb-6">
            <TabsTrigger value="users" className="gap-1.5"><Users className="h-4 w-4" />Users</TabsTrigger>
            <TabsTrigger value="leads" className="gap-1.5"><Phone className="h-4 w-4" />All Leads</TabsTrigger>
            <TabsTrigger value="settings" className="gap-1.5"><Settings className="h-4 w-4" />Settings</TabsTrigger>
          </TabsList>

          {/* USERS TAB */}
          <TabsContent value="users">
            <div className="mb-4">
              <div className="relative max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search users..."
                  value={searchUsers}
                  onChange={(e) => setSearchUsers(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-accent/50">
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">User ID</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Leads</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Role</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="border-t border-border hover:bg-accent/30">
                      <td className="px-4 py-3 font-medium">{u.full_name || "—"}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{u.id.slice(0, 8)}...</td>
                      <td className="px-4 py-3">{leadsPerUser[u.id] || 0}</td>
                      <td className="px-4 py-3">
                        <Select
                          value={getUserRole(u.id)}
                          onValueChange={(v) => handleSetRole(u.id, v)}
                          disabled={u.id === user?.id}
                        >
                          <SelectTrigger className="w-[120px] h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="user">User</SelectItem>
                            <SelectItem value="moderator">Moderator</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* LEADS TAB */}
          <TabsContent value="leads">
            <div className="mb-4">
              <div className="relative max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search leads..."
                  value={searchLeads}
                  onChange={(e) => setSearchLeads(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-accent/50">
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Phone</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Reason</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Status</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Reached</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Interested</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Owner</th>
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase text-muted-foreground">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLeads.slice(0, 100).map((l) => {
                    const owner = users.find((u) => u.id === l.user_id);
                    return (
                      <tr key={l.id} className="border-t border-border hover:bg-accent/30 cursor-pointer" onClick={() => navigate(`/leads/${l.id}`)}>
                        <td className="px-4 py-3 font-medium">{l.first_name} {l.last_name}</td>
                        <td className="px-4 py-3 font-mono text-xs">{l.phone}</td>
                        <td className="px-4 py-3 text-xs">{l.reason || "—"}</td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="text-xs">{l.status}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs">{l.reached || "—"}</td>
                        <td className="px-4 py-3 text-xs">{l.interested || "—"}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">{owner?.full_name || l.user_id.slice(0, 8)}</td>
                        <td className="px-4 py-3 text-xs">
                          {l.ai_score != null ? (
                            <Badge variant="outline" className="border-primary/30 text-primary">{l.ai_score}</Badge>
                          ) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredLeads.length > 100 && (
                <div className="px-4 py-2 text-xs text-muted-foreground border-t border-border">
                  Showing 100 of {filteredLeads.length} leads
                </div>
              )}
            </div>
          </TabsContent>

          {/* SETTINGS TAB */}
          <TabsContent value="settings">
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">AI Calling Configuration</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg bg-accent/50 border border-border p-4 text-sm space-y-2">
                    <p className="text-muted-foreground">Backend secrets are configured securely and cannot be viewed here.</p>
                    <ul className="space-y-1 text-xs">
                      <li>• <span className="font-mono">RETELL_API_KEY</span> — Configured ✓</li>
                      <li>• <span className="font-mono">RETELL_AGENT_ID</span> — Required</li>
                      <li>• <span className="font-mono">RETELL_FROM_NUMBER</span> — Required</li>
                      <li>• <span className="font-mono">LOVABLE_API_KEY</span> — Configured ✓</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Platform Usage</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Users</span>
                    <span className="font-medium">{totalUsers}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Leads</span>
                    <span className="font-medium">{totalLeads}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Calls</span>
                    <span className="font-medium">{totalCalls}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Call Time</span>
                    <span className="font-medium">{Math.round(totalDuration / 60)} min</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Call Duration</span>
                    <span className="font-medium">{totalCalls > 0 ? Math.round(totalDuration / totalCalls) : 0}s</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
