import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Phone, Clock, Activity, TrendingUp, BarChart3, Mic, RefreshCw } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, subDays, startOfDay } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  ChartContainer, ChartTooltip, ChartTooltipContent,
} from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line, PieChart, Pie, Cell } from "recharts";

const INTENT_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--destructive))",
  "hsl(220, 70%, 55%)",
  "hsl(45, 90%, 50%)",
  "hsl(280, 60%, 55%)",
  "hsl(180, 50%, 45%)",
  "hsl(15, 80%, 55%)",
  "hsl(320, 60%, 50%)",
];

const OverviewTab = () => {
  const [syncing, setSyncing] = useState(false);
  const queryClient = useQueryClient();
  const { data: calls } = useQuery({
    queryKey: ["retell-overview-calls"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calls")
        .select("id, duration_seconds, detected_intent, sentiment_score, call_quality_score, created_at, recording_url")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data || [];
    },
  });

  const totalCalls = calls?.length || 0;
  const totalDuration = calls?.reduce((s, c) => s + (c.duration_seconds || 0), 0) || 0;
  const avgDuration = totalCalls > 0 ? Math.round(totalDuration / totalCalls) : 0;
  const avgSentiment = totalCalls > 0
    ? Math.round((calls?.reduce((s, c) => s + (c.sentiment_score || 0), 0) || 0) / totalCalls)
    : 0;
  const avgQuality = totalCalls > 0
    ? Math.round((calls?.reduce((s, c) => s + (c.call_quality_score || 0), 0) || 0) / totalCalls)
    : 0;
  const withRecording = calls?.filter(c => c.recording_url).length || 0;

  // Call volume by day (last 14 days)
  const volumeData = (() => {
    const days: Record<string, number> = {};
    for (let i = 13; i >= 0; i--) {
      const d = format(subDays(new Date(), i), "MMM d");
      days[d] = 0;
    }
    calls?.forEach(c => {
      const d = format(new Date(c.created_at), "MMM d");
      if (d in days) days[d]++;
    });
    return Object.entries(days).map(([date, count]) => ({ date, calls: count }));
  })();

  // Sentiment trend (last 14 days)
  const sentimentData = (() => {
    const days: Record<string, { total: number; count: number }> = {};
    for (let i = 13; i >= 0; i--) {
      const d = format(subDays(new Date(), i), "MMM d");
      days[d] = { total: 0, count: 0 };
    }
    calls?.forEach(c => {
      if (c.sentiment_score == null) return;
      const d = format(new Date(c.created_at), "MMM d");
      if (d in days) {
        days[d].total += c.sentiment_score;
        days[d].count++;
      }
    });
    return Object.entries(days).map(([date, v]) => ({
      date,
      sentiment: v.count > 0 ? Math.round(v.total / v.count) : null,
    }));
  })();

  // Intent breakdown for pie chart
  const intentBreakdown: Record<string, number> = {};
  calls?.forEach(c => {
    const intent = c.detected_intent || "unknown";
    intentBreakdown[intent] = (intentBreakdown[intent] || 0) + 1;
  });
  const intentPieData = Object.entries(intentBreakdown)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name: name.replace(/_/g, " "), value }));

  const stats = [
    { label: "Total Calls", value: totalCalls, icon: Phone },
    { label: "Total Minutes", value: Math.round(totalDuration / 60), icon: Clock },
    { label: "Avg Duration", value: `${avgDuration}s`, icon: Activity },
    { label: "Avg Sentiment", value: `${avgSentiment}%`, icon: TrendingUp },
    { label: "Avg Quality", value: `${avgQuality}%`, icon: BarChart3 },
    { label: "Recordings", value: withRecording, icon: Mic },
  ];

  const volumeConfig = { calls: { label: "Calls", color: "hsl(var(--primary))" } };
  const sentimentConfig = { sentiment: { label: "Sentiment", color: "hsl(220, 70%, 55%)" } };

  const handleSyncHistory = async () => {
    setSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke('retell-sync-history');
      if (error) throw error;
      const result = data as { synced: number; skipped: number; createdLeads: number; noLead: number };
      toast.success(`Synced ${result.synced} calls, created ${result.createdLeads} new contacts`);
      queryClient.invalidateQueries({ queryKey: ["retell-overview-calls"] });
    } catch (err: any) {
      toast.error(err.message || "Failed to sync history");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted-foreground">Overview</h3>
        <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={handleSyncHistory} disabled={syncing}>
          <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
          {syncing ? "Syncing..." : "Sync Retell History"}
        </Button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map(s => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <s.icon className="h-4 w-4 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
              <p className="text-2xl font-bold">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Call Volume (14 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={volumeConfig} className="h-[220px] w-full">
              <BarChart data={volumeData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} className="text-muted-foreground" />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="calls" fill="var(--color-calls)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Sentiment Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={sentimentConfig} className="h-[220px] w-full">
              <LineChart data={sentimentData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line type="monotone" dataKey="sentiment" stroke="var(--color-sentiment)" strokeWidth={2} connectNulls dot={false} />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Intent breakdown + recent calls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Intent Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {intentPieData.length > 0 ? (
              <div className="flex items-center gap-4">
                <div className="w-[140px] h-[140px]">
                  <ChartContainer config={{}} className="h-[140px] w-[140px]">
                    <PieChart>
                      <Pie data={intentPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} innerRadius={30}>
                        {intentPieData.map((_, i) => (
                          <Cell key={i} fill={INTENT_COLORS[i % INTENT_COLORS.length]} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ChartContainer>
                </div>
                <div className="space-y-1.5 flex-1">
                  {intentPieData.map((item, i) => (
                    <div key={item.name} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: INTENT_COLORS[i % INTENT_COLORS.length] }} />
                        <span className="capitalize text-xs">{item.name}</span>
                      </div>
                      <span className="font-medium text-xs">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No calls yet</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Recent Calls</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(calls || []).slice(0, 8).map(c => (
                <div key={c.id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs">{format(new Date(c.created_at), "MMM d, h:mm a")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{c.duration_seconds || 0}s</span>
                    {c.detected_intent && (
                      <Badge variant="outline" className="text-xs capitalize">
                        {c.detected_intent.replace(/_/g, " ")}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
              {(calls || []).length === 0 && <p className="text-sm text-muted-foreground">No calls yet</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OverviewTab;
