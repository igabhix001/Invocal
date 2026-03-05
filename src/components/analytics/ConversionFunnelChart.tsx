import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowDown } from "lucide-react";

interface Props {
  leads: any[];
  calls: any[];
}

const STAGES = [
  { key: "total", label: "Total Leads", color: "hsl(220 70% 55%)" },
  { key: "contacted", label: "Contacted", color: "hsl(190 70% 45%)" },
  { key: "reached", label: "Reached", color: "hsl(45 93% 47%)" },
  { key: "interested", label: "Interested", color: "hsl(30 90% 50%)" },
  { key: "converted", label: "Converted", color: "hsl(145 63% 42%)" },
];

const ConversionFunnelChart = ({ leads, calls }: Props) => {
  const funnel = useMemo(() => {
    const total = leads.length;
    const contacted = leads.filter(l => l.status === "Called" || l.status === "Converted" || l.status === "Done").length;
    const reached = leads.filter(l => l.reached === "Yes").length;
    const interested = leads.filter(l => l.interested === "Yes").length;
    const converted = leads.filter(l => l.status === "Converted" || l.status === "Done").length;
    return [total, contacted, reached, interested, converted];
  }, [leads]);

  const maxVal = Math.max(funnel[0], 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Conversion Funnel</CardTitle>
      </CardHeader>
      <CardContent>
        {funnel[0] === 0 ? (
          <p className="text-center text-muted-foreground py-12">No lead data yet</p>
        ) : (
          <div className="space-y-1">
            {STAGES.map((stage, i) => {
              const val = funnel[i];
              const pct = maxVal > 0 ? (val / maxVal) * 100 : 0;
              const dropPct = i > 0 && funnel[i - 1] > 0
                ? Math.round((1 - val / funnel[i - 1]) * 100)
                : null;
              return (
                <div key={stage.key}>
                  {i > 0 && (
                    <div className="flex items-center justify-center gap-2 py-1">
                      <ArrowDown className="h-3 w-3 text-muted-foreground" />
                      {dropPct !== null && (
                        <span className="text-xs text-destructive font-medium">-{dropPct}% drop</span>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-20 text-right shrink-0">{stage.label}</span>
                    <div className="flex-1 relative">
                      <div
                        className="h-10 rounded-md flex items-center justify-end pr-3 transition-all duration-500"
                        style={{
                          width: `${Math.max(pct, 8)}%`,
                          backgroundColor: stage.color,
                          opacity: 0.85 + (i * 0.03),
                        }}
                      >
                        <span className="text-xs font-bold text-white drop-shadow-sm">
                          {val.toLocaleString()} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ConversionFunnelChart;
