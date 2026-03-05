import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { DollarSign, TrendingDown, Phone, Target } from "lucide-react";

interface Props {
  calls: any[];
  leads: any[];
}

const CostTrackingChart = ({ calls, leads }: Props) => {
  const stats = useMemo(() => {
    const totalCost = calls.reduce((s, c) => s + (c.cost || 0), 0);
    const totalCalls = calls.length;
    const avgCostPerCall = totalCalls > 0 ? totalCost / totalCalls : 0;
    const converted = leads.filter(l => l.status === "Converted" || l.status === "Done").length;
    const costPerConversion = converted > 0 ? totalCost / converted : 0;

    // Daily cost breakdown
    const byDay: Record<string, { cost: number; calls: number }> = {};
    calls.forEach(c => {
      const day = new Date(c.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      if (!byDay[day]) byDay[day] = { cost: 0, calls: 0 };
      byDay[day].cost += c.cost || 0;
      byDay[day].calls++;
    });
    const dailyData = Object.entries(byDay).map(([date, d]) => ({
      date,
      cost: parseFloat(d.cost.toFixed(2)),
      calls: d.calls,
      avgCost: d.calls > 0 ? parseFloat((d.cost / d.calls).toFixed(3)) : 0,
    }));

    return { totalCost, totalCalls, avgCostPerCall, costPerConversion, dailyData, converted };
  }, [calls, leads]);

  const kpis = [
    { label: "Total Spend", value: `$${stats.totalCost.toFixed(2)}`, icon: DollarSign },
    { label: "Cost / Call", value: `$${stats.avgCostPerCall.toFixed(3)}`, icon: TrendingDown },
    { label: "Calls Made", value: stats.totalCalls.toLocaleString(), icon: Phone },
    { label: "Cost / Conversion", value: stats.converted > 0 ? `$${stats.costPerConversion.toFixed(2)}` : "N/A", icon: Target },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map(k => (
          <Card key={k.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <k.icon className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="text-lg font-bold font-display">{k.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daily Spend & Volume</CardTitle>
        </CardHeader>
        <CardContent>
          {stats.dailyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={stats.dailyData}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="cost" tick={{ fontSize: 11 }} tickFormatter={v => `$${v}`} />
                <YAxis yAxisId="calls" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: number, name: string) => name === "cost" ? `$${val.toFixed(2)}` : val} />
                <Legend />
                <Area yAxisId="cost" type="monotone" dataKey="cost" stroke="hsl(145 63% 42%)" fill="hsl(145 63% 42% / 0.2)" name="Cost ($)" />
                <Area yAxisId="calls" type="monotone" dataKey="calls" stroke="hsl(220 70% 55%)" fill="hsl(220 70% 55% / 0.2)" name="Calls" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-muted-foreground py-12">No cost data yet</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CostTrackingChart;
