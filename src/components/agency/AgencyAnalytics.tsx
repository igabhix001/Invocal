import { useSubAccount } from "@/hooks/useSubAccount";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Users, Phone, MessageSquare, TrendingUp } from "lucide-react";

const COLORS = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

export function AgencyAnalytics() {
  const { agency, subAccounts } = useSubAccount();

  const { data: stats } = useQuery({
    queryKey: ["agency-analytics", agency?.id, subAccounts.length],
    enabled: !!agency && subAccounts.length > 0,
    queryFn: async () => {
      const subIds = subAccounts.map((s) => s.id);

      const [leadsRes, callsRes, smsRes] = await Promise.all([
        supabase.from("leads").select("sub_account_id, created_at").in("sub_account_id", subIds),
        supabase.from("calls").select("sub_account_id, duration_seconds, disposition, created_at").in("sub_account_id", subIds),
        supabase.from("sms_messages").select("sub_account_id, direction").in("sub_account_id", subIds),
      ]);

      const leads = leadsRes.data || [];
      const calls = callsRes.data || [];
      const sms = smsRes.data || [];

      // Per-account breakdown
      const perAccount = subAccounts.map((sa) => {
        const acctLeads = leads.filter((l: any) => l.sub_account_id === sa.id).length;
        const acctCalls = calls.filter((c: any) => c.sub_account_id === sa.id);
        const acctSms = sms.filter((s: any) => s.sub_account_id === sa.id).length;
        const totalDuration = acctCalls.reduce((sum: number, c: any) => sum + (c.duration_seconds || 0), 0);
        const avgDuration = acctCalls.length > 0 ? Math.round(totalDuration / acctCalls.length) : 0;

        // Usage limits from settings
        const settings = (sa.settings || {}) as Record<string, any>;
        const callLimit = settings.call_limit || 1000;
        const smsLimit = settings.sms_limit || 500;
        const leadLimit = settings.lead_limit || 5000;

        return {
          name: sa.name,
          id: sa.id,
          leads: acctLeads,
          calls: acctCalls.length,
          sms: acctSms,
          avgDuration,
          callLimit,
          smsLimit,
          leadLimit,
          callUsage: Math.min(100, Math.round((acctCalls.length / callLimit) * 100)),
          smsUsage: Math.min(100, Math.round((acctSms / smsLimit) * 100)),
          leadUsage: Math.min(100, Math.round((acctLeads / leadLimit) * 100)),
        };
      });

      // Disposition breakdown
      const dispositionCounts: Record<string, number> = {};
      calls.forEach((c: any) => {
        const d = c.disposition || "No Disposition";
        dispositionCounts[d] = (dispositionCounts[d] || 0) + 1;
      });
      const dispositionData = Object.entries(dispositionCounts)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6);

      return {
        totalLeads: leads.length,
        totalCalls: calls.length,
        totalSms: sms.length,
        perAccount,
        dispositionData,
      };
    },
  });

  if (!stats) return null;

  return (
    <div className="space-y-6">
      {/* Aggregate KPIs */}
      <div className="grid gap-4 md:grid-cols-4">
        {[
          { label: "Total Contacts", value: stats.totalLeads, icon: Users },
          { label: "Total Calls", value: stats.totalCalls, icon: Phone },
          { label: "Total SMS", value: stats.totalSms, icon: MessageSquare },
          { label: "Accounts", value: stats.perAccount.length, icon: TrendingUp },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <kpi.icon className="h-4 w-4" />
                <span className="text-xs">{kpi.label}</span>
              </div>
              <p className="text-2xl font-bold">{kpi.value.toLocaleString()}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Cross-account comparison bar chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account Comparison</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stats.perAccount}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="leads" name="Contacts" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="calls" name="Calls" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="sms" name="SMS" fill="hsl(var(--chart-3))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Disposition breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Disposition Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.dispositionData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={stats.dispositionData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {stats.dispositionData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">No call data</p>
            )}
          </CardContent>
        </Card>

        {/* Usage limits per account */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Usage & Limits</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {stats.perAccount.map((acct) => (
              <div key={acct.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{acct.name}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {acct.calls}/{acct.callLimit} calls
                  </Badge>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground w-12">Calls</span>
                    <Progress value={acct.callUsage} className="h-2 flex-1" />
                    <span className="text-[10px] text-muted-foreground w-8">{acct.callUsage}%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground w-12">SMS</span>
                    <Progress value={acct.smsUsage} className="h-2 flex-1" />
                    <span className="text-[10px] text-muted-foreground w-8">{acct.smsUsage}%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground w-12">Leads</span>
                    <Progress value={acct.leadUsage} className="h-2 flex-1" />
                    <span className="text-[10px] text-muted-foreground w-8">{acct.leadUsage}%</span>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
