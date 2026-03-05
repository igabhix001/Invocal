import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  calls: any[];
}

type SortKey = "total" | "avgDuration" | "avgSentiment" | "avgQuality";

const AgentPerformanceChart = ({ calls }: Props) => {
  const [sortKey, setSortKey] = useState<SortKey>("total");
  const [sortAsc, setSortAsc] = useState(false);

  const agents = useMemo(() => {
    const map: Record<string, { total: number; durations: number[]; sentiments: number[]; qualities: number[]; inbound: number; outbound: number }> = {};
    calls.forEach((c) => {
      const name = c.agent_name || "Unknown Agent";
      if (!map[name]) map[name] = { total: 0, durations: [], sentiments: [], qualities: [], inbound: 0, outbound: 0 };
      map[name].total++;
      if (c.duration_seconds) map[name].durations.push(c.duration_seconds);
      if (c.sentiment_score != null) map[name].sentiments.push(c.sentiment_score);
      if (c.call_quality_score != null) map[name].qualities.push(c.call_quality_score);
      if (c.direction === "inbound") map[name].inbound++;
      else map[name].outbound++;
    });

    const avg = (arr: number[]) => arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

    return Object.entries(map).map(([name, d]) => ({
      name,
      total: d.total,
      avgDuration: avg(d.durations),
      avgSentiment: avg(d.sentiments),
      avgQuality: avg(d.qualities),
      inbound: d.inbound,
      outbound: d.outbound,
    }));
  }, [calls]);

  const sorted = useMemo(() => {
    const s = [...agents].sort((a, b) => sortAsc ? a[sortKey] - b[sortKey] : b[sortKey] - a[sortKey]);
    return s;
  }, [agents, sortKey, sortAsc]);

  const chartData = useMemo(() => [...agents].sort((a, b) => b.total - a.total).slice(0, 10), [agents]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(false); }
  };

  const SortBtn = ({ k, label }: { k: SortKey; label: string }) => (
    <Button variant="ghost" size="sm" className="h-auto p-0 font-medium text-muted-foreground hover:text-foreground" onClick={() => toggleSort(k)}>
      {label} <ArrowUpDown className="ml-1 h-3 w-3" />
    </Button>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Agent Performance</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {chartData.length > 0 ? (
          <>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={chartData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={120} />
                <Tooltip />
                <Bar dataKey="inbound" stackId="a" fill="hsl(220 70% 55%)" name="Inbound" />
                <Bar dataKey="outbound" stackId="a" fill="hsl(145 63% 42%)" name="Outbound" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>

            <div className="overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agent</TableHead>
                    <TableHead><SortBtn k="total" label="Calls" /></TableHead>
                    <TableHead><SortBtn k="avgDuration" label="Avg Duration" /></TableHead>
                    <TableHead><SortBtn k="avgSentiment" label="Avg Sentiment" /></TableHead>
                    <TableHead><SortBtn k="avgQuality" label="Avg Quality" /></TableHead>
                    <TableHead>In / Out</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map((a) => (
                    <TableRow key={a.name}>
                      <TableCell className="font-medium">{a.name}</TableCell>
                      <TableCell>{a.total}</TableCell>
                      <TableCell>{Math.floor(a.avgDuration / 60)}m {a.avgDuration % 60}s</TableCell>
                      <TableCell>{a.avgSentiment || "—"}</TableCell>
                      <TableCell>{a.avgQuality || "—"}</TableCell>
                      <TableCell>{a.inbound} / {a.outbound}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        ) : (
          <p className="text-center text-muted-foreground py-12">No call data yet</p>
        )}
      </CardContent>
    </Card>
  );
};

export default AgentPerformanceChart;
