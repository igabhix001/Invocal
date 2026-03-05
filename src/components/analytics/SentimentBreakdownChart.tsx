import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";

interface Props {
  calls: any[];
}

const SENTIMENT_COLORS: Record<string, string> = {
  positive: "hsl(145 63% 42%)",
  neutral: "hsl(220 14% 60%)",
  negative: "hsl(0 84% 60%)",
  unknown: "hsl(220 14% 75%)",
};

const SentimentBreakdownChart = ({ calls }: Props) => {
  const data = useMemo(() => {
    const counts: Record<string, number> = {};
    calls.forEach(c => {
      const s = c.user_sentiment || "unknown";
      counts[s] = (counts[s] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value, color: SENTIMENT_COLORS[name] || SENTIMENT_COLORS.unknown }))
      .sort((a, b) => b.value - a.value);
  }, [calls]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Caller Sentiment Analysis</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="value" name="Calls" radius={[4, 4, 0, 0]}>
                {data.map((d, i) => (
                  <Cell key={i} fill={d.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-center text-muted-foreground py-12">No sentiment data yet</p>
        )}
      </CardContent>
    </Card>
  );
};

export default SentimentBreakdownChart;
