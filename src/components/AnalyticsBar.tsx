import { Phone, PhoneCall, PhoneOff, Users, ThumbsUp, UserCheck } from "lucide-react";
import type { Lead } from "@/components/LeadsTable";

interface AnalyticsBarProps {
  leads: Lead[];
}

const AnalyticsBar = ({ leads }: AnalyticsBarProps) => {
  const total = leads.length;
  const called = leads.filter((l) => l.status === "Called").length;
  const waiting = leads.filter((l) => l.status === "Waiting").length;
  const failed = leads.filter((l) => l.status === "Failed").length;
  const reached = leads.filter((l) => l.reached === "Yes").length;
  const interested = leads.filter((l) => l.interested === "Yes").length;

  const stats = [
    {
      label: "Total Contacts",
      value: total,
      icon: Users,
      color: "text-foreground",
      bg: "bg-secondary/80",
    },
    {
      label: "Called",
      value: called,
      icon: PhoneCall,
      color: "text-[hsl(var(--status-success))]",
      bg: "bg-[hsl(var(--status-success))]/15",
    },
    {
      label: "Waiting",
      value: waiting,
      icon: Phone,
      color: "text-[hsl(var(--status-waiting))]",
      bg: "bg-[hsl(var(--status-waiting))]/15",
    },
    {
      label: "Failed",
      value: failed,
      icon: PhoneOff,
      color: "text-[hsl(var(--status-failed))]",
      bg: "bg-[hsl(var(--status-failed))]/15",
    },
    {
      label: "Reached",
      value: reached,
      suffix: called > 0 ? ` (${Math.round((reached / called) * 100)}%)` : "",
      icon: UserCheck,
      color: "text-primary",
      bg: "bg-primary/15",
    },
    {
      label: "Interested",
      value: interested,
      suffix: reached > 0 ? ` (${Math.round((interested / reached) * 100)}%)` : "",
      icon: ThumbsUp,
      color: "text-emerald-500",
      bg: "bg-emerald-500/15",
    },
  ];

  return (
    <div className="flex items-center gap-3 sm:gap-6 px-4 py-2.5 bg-card/60 border-b border-border/80 overflow-x-auto shrink-0 scrollbar-none">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="flex items-center gap-2.5 shrink-0 min-w-fit"
        >
          <div className={`h-7 w-7 sm:h-8 sm:w-8 rounded-md ${stat.bg} flex items-center justify-center shrink-0`}>
            <stat.icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${stat.color}`} />
          </div>
          <div>
            <p className="text-[10px] sm:text-xs text-muted-foreground leading-none mb-1 font-medium">{stat.label}</p>
            <p className="text-xs sm:text-sm font-bold leading-none">
              {stat.value}
              {stat.suffix && (
                <span className="text-[10px] font-normal text-muted-foreground ml-1">{stat.suffix}</span>
              )}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default AnalyticsBar;
