import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface Props {
  calls: any[];
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const CallVolumeHeatmap = ({ calls }: Props) => {
  const { grid, maxCount } = useMemo(() => {
    const g: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
    calls.forEach((c) => {
      const d = new Date(c.created_at);
      const dow = (d.getDay() + 6) % 7; // Mon=0
      const hour = d.getHours();
      g[dow][hour]++;
    });
    const max = Math.max(1, ...g.flat());
    return { grid: g, maxCount: max };
  }, [calls]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Call Volume Heatmap</CardTitle>
      </CardHeader>
      <CardContent>
        {calls.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">No call data yet</p>
        ) : (
          <TooltipProvider delayDuration={100}>
            <div className="overflow-x-auto">
              <div className="min-w-[700px]">
                {/* Hour headers */}
                <div className="grid gap-px ml-10" style={{ gridTemplateColumns: `repeat(24, minmax(0, 1fr))` }}>
                  {HOURS.map((h) => (
                    <div key={h} className="text-[10px] text-muted-foreground text-center">
                      {h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`}
                    </div>
                  ))}
                </div>
                {/* Grid rows */}
                {DAYS.map((day, di) => (
                  <div key={day} className="flex items-center gap-1">
                    <span className="w-9 text-xs text-muted-foreground text-right shrink-0">{day}</span>
                    <div className="grid gap-px flex-1" style={{ gridTemplateColumns: `repeat(24, minmax(0, 1fr))` }}>
                      {HOURS.map((h) => {
                        const count = grid[di][h];
                        const intensity = count / maxCount;
                        return (
                          <Tooltip key={h}>
                            <TooltipTrigger asChild>
                              <div
                                className="aspect-square rounded-sm min-h-[16px]"
                                style={{
                                  backgroundColor: count === 0
                                    ? "hsl(var(--muted))"
                                    : `hsl(var(--primary) / ${0.15 + intensity * 0.85})`,
                                }}
                              />
                            </TooltipTrigger>
                            <TooltipContent side="top" className="text-xs">
                              {day} {h}:00 — {count} call{count !== 1 ? "s" : ""}
                            </TooltipContent>
                          </Tooltip>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </TooltipProvider>
        )}
      </CardContent>
    </Card>
  );
};

export default CallVolumeHeatmap;
