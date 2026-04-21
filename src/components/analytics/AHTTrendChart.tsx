import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, PhoneIncoming, PhoneOutgoing, Timer } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

interface Props {
  calls: any[];
}

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
};

const AHTTrendChart = ({ calls }: Props) => {
  const { trendData, overallAHT, inboundAHT, outboundAHT, longestCall } = useMemo(() => {
    const byDay: Record<string, { inDur: number[]; outDur: number[] }> = {};
    const allDur: number[] = [];
    const inDur: number[] = [];
    const outDur: number[] = [];
    let longest = 0;

    calls.forEach((c) => {
      const dur = c.duration_seconds || 0;
      if (dur === 0) return;
      const day = new Date(c.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      if (!byDay[day]) byDay[day] = { inDur: [], outDur: [] };
      allDur.push(dur);
      if (dur > longest) longest = dur;
      if (c.direction === "inbound") {
        byDay[day].inDur.push(dur);
        inDur.push(dur);
      } else {
        byDay[day].outDur.push(dur);
        outDur.push(dur);
      }
    });

    const avg = (arr: number[]) => arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

    return {
      trendData: Object.entries(byDay).map(([date, d]) => ({
        date,
        inbound: avg(d.inDur),
        outbound: avg(d.outDur),
      })),
      overallAHT: avg(allDur),
      inboundAHT: avg(inDur),
      outboundAHT: avg(outDur),
      longestCall: longest,
    };
  }, [calls]);

  const kpis = [
    { label: "Overall AHT", value: fmt(overallAHT), icon: Clock },
    { label: "Inbound AHT", value: fmt(inboundAHT), icon: PhoneIncoming },
    { label: "Outbound AHT", value: fmt(outboundAHT), icon: PhoneOutgoing },
    { label: "Longest Call", value: fmt(longestCall), icon: Timer },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Average Handle Time Trend</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 12 }} unit="s" />
              <Tooltip formatter={(v: number) => fmt(v)} />
              <Legend />
              <Line type="monotone" dataKey="inbound" stroke="hsl(220 70% 55%)" name="Inbound AHT" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="outbound" stroke="hsl(145 63% 42%)" name="Outbound AHT" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-center text-muted-foreground py-12">No call data yet</p>
        )}
      </CardContent>
    </Card>
  );
};

export default AHTTrendChart;
