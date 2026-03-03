import { Phone, PhoneCall, PhoneOff, Users, ThumbsUp, UserCheck } from "lucide-react";
import type { Lead } from "@/components/LeadsTable";

interface AnalyticsBarProps {
  leads: Lead[];
}

const AnalyticsBar = ({ leads }: AnalyticsBarProps) => {
  const total = leads.length;
  const called = leads.filter((l) => l.status === "Called").length;
  const waiting = leads.filter((l) => l.status === "Waiting to be called").length;
  const failed = leads.filter((l) => l.status === "Failed").length;
  const reached = leads.filter((l) => l.reached === "Yes").length;
  const interested = leads.filter((l) => l.interested === "Yes").length;

  const stats = [
    {
      label: "Total Contacts",
      value: total,
      icon: Users,
      color: "text-foreground",
      bg: "bg-secondary",
    },
    {
      label: "Called",
      value: called,
      icon: PhoneCall,
      color: "text-[hsl(var(--status-success))]",
      bg: "bg-[hsl(var(--status-success))]/10",
    },
    {
      label: "Waiting",
      value: waiting,
      icon: Phone,
      color: "text-[hsl(var(--status-waiting))]",
      bg: "bg-[hsl(var(--status-waiting))]/10",
    },
    {
      label: "Failed",
      value: failed,
      icon: PhoneOff,
      color: "text-[hsl(var(--status-failed))]",
      bg: "bg-[hsl(var(--status-failed))]/10",
    },
    {
      label: "Reached",
      value: reached,
      suffix: called > 0 ? ` (${Math.round((reached / called) * 100)}%)` : "",
      icon: UserCheck,
      color: "text-primary",
      bg: "bg-primary/10",
    },
    {
      label: "Interested",
      value: interested,
      suffix: reached > 0 ? ` (${Math.round((interested / reached) * 100)}%)` : "",
      icon: ThumbsUp,
      color: "text-primary",
      bg: "bg-primary/10",
    },
  ];

  return (
    <div className="flex items-center gap-4 px-4 py-3 bg-card border-b border-border overflow-x-auto">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="flex items-center gap-2.5 min-w-fit"
        >
          <div className={`h-8 w-8 rounded-lg ${stat.bg} flex items-center justify-center`}>
            <stat.icon className={`h-4 w-4 ${stat.color}`} />
          </div>
          <div>
            <p className="text-xs text-muted-foreground leading-none mb-0.5">{stat.label}</p>
            <p className="text-sm font-semibold leading-none">
              {stat.value}
              {stat.suffix && (
                <span className="text-xs font-normal text-muted-foreground">{stat.suffix}</span>
              )}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default AnalyticsBar;
