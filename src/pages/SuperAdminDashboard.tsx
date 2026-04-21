import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { usePlatformAdmin } from "@/hooks/usePlatformAdmin";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Building2, Users, Phone, MessageSquare, TrendingUp,
  ArrowRight, DollarSign, Activity, Shield, AlertCircle,
  CheckCircle2, Clock, Zap, BarChart3,
} from "lucide-react";
import { toast } from "sonner";

interface OrgStat {
  id: string;
  name: string;
  slug: string;
  subscription_tier: string;
  is_active: boolean;
  created_at: string;
  member_count: number;
  lead_count: number;
  call_count: number;
  current_month_calls: number;
  current_month_sms: number;
  max_calls_per_month: number;
  max_sms_per_month: number;
  owner_email: string | null;
}

const tierPrice: Record<string, number> = {
  trial: 0, starter: 99, growth: 249, business: 499, enterprise: 999,
};

const tierColor: Record<string, string> = {
  trial: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  starter: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
  growth: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  business: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
  enterprise: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
};

export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const { isPlatformAdmin, loading: adminLoading } = usePlatformAdmin();
  const [orgs, setOrgs] = useState<OrgStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (adminLoading) return;
    if (!isPlatformAdmin) {
      toast.error("Access denied. Platform admin only.");
      navigate("/");
      return;
    }
    fetchStats();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlatformAdmin, adminLoading]);

  const fetchStats = async () => {
    const { data, error } = await supabase
      .from("organizations")
      .select(`
        id, name, slug, subscription_tier, is_active, created_at,
        max_calls_per_month, max_sms_per_month,
        current_month_calls, current_month_sms
      `)
      .order("created_at", { ascending: false });

    if (error) { toast.error("Failed to load organizations"); setLoading(false); return; }

    // Enrich with member/lead/call counts
    const sb = supabase as any;
    const enriched = await Promise.all((data || []).map(async (org) => {
      const [membersRes, leadsRes, callsRes] = await Promise.all([
        sb.from("organization_members").select("id", { count: "exact", head: true }).eq("org_id", org.id).eq("is_active", true),
        supabase.from("leads").select("id", { count: "exact", head: true }).eq("org_id", org.id),
        supabase.from("calls").select("id", { count: "exact", head: true }).eq("org_id", org.id),
      ]);
      return {
        ...org,
        member_count: membersRes.count || 0,
        lead_count: leadsRes.count || 0,
        call_count: callsRes.count || 0,
        owner_email: null as string | null,
      };
    }));

    setOrgs(enriched);
    setLoading(false);
  };

  if (adminLoading || loading) {
    return (
      <DashboardLayout title="Platform Admin" subtitle="Loading...">
        <div className="flex items-center justify-center h-64">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  if (!isPlatformAdmin) return null;

  const activeOrgs = orgs.filter(o => o.is_active);
  const totalMRR = activeOrgs.reduce((s, o) => s + (tierPrice[o.subscription_tier] || 0), 0);
  const totalLeads = orgs.reduce((s, o) => s + o.lead_count, 0);
  const totalCalls = orgs.reduce((s, o) => s + o.call_count, 0);
  const thisMonthCalls = orgs.reduce((s, o) => s + o.current_month_calls, 0);
  const thisMonthSms = orgs.reduce((s, o) => s + o.current_month_sms, 0);

  const tierBreakdown = ["trial", "starter", "growth", "business", "enterprise"].map(tier => ({
    tier,
    count: activeOrgs.filter(o => o.subscription_tier === tier).length,
  }));

  const recentOrgs = orgs.slice(0, 5);

  return (
    <DashboardLayout title="Platform Admin" subtitle="Manage all organizations and platform health">
      <div className="flex-1 overflow-auto p-6 space-y-6">

        {/* Header alert */}
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 dark:bg-amber-950/30 dark:border-amber-800">
          <Shield className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
          <p className="text-sm text-amber-800 dark:text-amber-300">
            <strong>Platform Admin Mode.</strong> You have full visibility across all organizations. Handle with care.
          </p>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {[
            { label: "Total Orgs", value: orgs.length, icon: Building2, color: "text-blue-500" },
            { label: "Active Orgs", value: activeOrgs.length, icon: CheckCircle2, color: "text-emerald-500" },
            { label: "Monthly MRR", value: `$${totalMRR.toLocaleString()}`, icon: DollarSign, color: "text-green-500" },
            { label: "Total Leads", value: totalLeads.toLocaleString(), icon: Users, color: "text-purple-500" },
            { label: "Calls This Month", value: thisMonthCalls.toLocaleString(), icon: Phone, color: "text-orange-500" },
            { label: "SMS This Month", value: thisMonthSms.toLocaleString(), icon: MessageSquare, color: "text-pink-500" },
          ].map((stat) => (
            <Card key={stat.label} className="border-border/50 hover:border-border transition-colors">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground font-medium">{stat.label}</p>
                    <p className="text-xl font-bold mt-1 font-display">{stat.value}</p>
                  </div>
                  <stat.icon className={`h-5 w-5 ${stat.color} mt-0.5`} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Plan Distribution */}
          <Card className="md:col-span-1">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Plan Distribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {tierBreakdown.map(({ tier, count }) => (
                <div key={tier} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${tierColor[tier]}`}>
                      {tier}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${activeOrgs.length ? (count / activeOrgs.length) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-sm font-semibold w-6 text-right">{count}</span>
                  </div>
                </div>
              ))}
              <div className="pt-2 border-t mt-4">
                <p className="text-xs text-muted-foreground">Est. MRR</p>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">${totalMRR.toLocaleString()}<span className="text-sm font-normal text-muted-foreground">/mo</span></p>
              </div>
            </CardContent>
          </Card>

          {/* Recent Organizations */}
          <Card className="md:col-span-2">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Recently Joined</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => navigate("/super-admin/orgs")} className="h-7 text-xs gap-1">
                View All <ArrowRight className="h-3 w-3" />
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {recentOrgs.map((org) => (
                  <div key={org.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/40 hover:bg-muted/70 transition-colors cursor-pointer"
                    onClick={() => navigate("/super-admin/orgs")}>
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-sm font-bold">
                        {org.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{org.name}</p>
                        <p className="text-xs text-muted-foreground">{org.member_count} users · {org.lead_count} leads</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${tierColor[org.subscription_tier]}`}>
                        {org.subscription_tier}
                      </span>
                      {org.is_active
                        ? <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        : <AlertCircle className="h-4 w-4 text-red-500" />}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Manage Organizations", icon: Building2, action: () => navigate("/super-admin/orgs"), desc: "View, edit, suspend orgs" },
                { label: "Platform Audit Log", icon: Activity, action: () => navigate("/admin/audit-log"), desc: "All platform events" },
                { label: "Usage Analytics", icon: BarChart3, action: () => navigate("/analytics"), desc: "Platform-wide usage" },
                { label: "System Settings", icon: Zap, action: () => navigate("/settings"), desc: "Global platform config" },
              ].map((action) => (
                <button
                  key={action.label}
                  onClick={action.action}
                  className="flex flex-col items-start gap-2 p-4 rounded-xl border border-border/50 bg-card hover:bg-accent/50 hover:border-border transition-all text-left group"
                >
                  <action.icon className="h-5 w-5 text-primary group-hover:scale-110 transition-transform" />
                  <div>
                    <p className="text-sm font-semibold">{action.label}</p>
                    <p className="text-xs text-muted-foreground">{action.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
