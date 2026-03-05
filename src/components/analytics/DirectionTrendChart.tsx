import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PhoneIncoming, PhoneOutgoing, TrendingUp } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

interface Props {
  calls: any[];
}

const DirectionTrendChart = ({ calls }: Props) => {
  const { trendData, totalInbound, totalOutbound, inboundAnswerRate } = useMemo(() => {
    const byDay: Record<string, { inbound: number; outbound: number }> = {};
    let totalIn = 0;
    let totalOut = 0;
    let inboundAnswered = 0;

    calls.forEach((c) => {
      const day = new Date(c.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      if (!byDay[day]) byDay[day] = { inbound: 0, outbound: 0 };
      if (c.direction === "inbound") {
        byDay[day].inbound++;
        totalIn++;
        if (c.duration_seconds && c.duration_seconds > 5) inboundAnswered++;
      } else {
        byDay[day].outbound++;
        totalOut++;
      }
    });

    return {
      trendData: Object.entries(byDay).map(([date, d]) => ({ date, ...d })),
      totalInbound: totalIn,
      totalOutbound: totalOut,
      inboundAnswerRate: totalIn > 0 ? Math.round((inboundAnswered / totalIn) * 100) : 0,
    };
  }, [calls]);

  const kpis = [
    { label: "Total Inbound", value: totalInbound, icon: PhoneIncoming },
    { label: "Total Outbound", value: totalOutbound, icon: PhoneOutgoing },
    { label: "Inbound Answer Rate", value: `${inboundAnswerRate}%`, icon: TrendingUp },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Inbound vs Outbound Trends</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          {kpis.map((k) => (
            <div key={k.label} className="flex items-center gap-2 rounded-lg border p-3">
              <k.icon className="h-4 w-4 text-primary shrink-0" />
              <div>
                <p className="text-lg font-bold">{k.value}</p>
                <p className="text-xs text-muted-foreground">{k.label}</p>
              </div>
            </div>
          ))}
        </div>
        {trendData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="inbound" stackId="a" fill="hsl(220 70% 55%)" name="Inbound" radius={[0, 0, 0, 0]} />
              <Bar dataKey="outbound" stackId="a" fill="hsl(145 63% 42%)" name="Outbound" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-center text-muted-foreground py-12">No call data yet</p>
        )}
      </CardContent>
    </Card>
  );
};

export default DirectionTrendChart;
