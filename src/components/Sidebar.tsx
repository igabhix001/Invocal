import { Phone, Activity, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SidebarProps {
  onStartCalling: () => void;
  isCalling: boolean;
}

const Sidebar = ({ onStartCalling, isCalling }: SidebarProps) => {
  return (
    <aside className="w-[320px] min-h-screen bg-sidebar-dark flex flex-col justify-between p-8 border-r border-border">
      <div>
        <div className="flex items-center gap-2 mb-12">
          <Bot className="h-5 w-5 text-primary" />
          <span className="text-sm font-medium tracking-wider uppercase text-muted-foreground">
            AI Voice Agent
          </span>
        </div>

        <h1 className="text-5xl font-bold leading-[1.1] mb-6 font-display text-gradient">
          Outbound
          <br />
          Caller
        </h1>

        <p className="text-muted-foreground text-base leading-relaxed mb-10 max-w-[260px]">
          Intelligent voice automation that connects with your leads — naturally,
          efficiently, and at scale.
        </p>

        <Button
          variant="cta"
          size="lg"
          className="w-full h-14 rounded-xl text-base gap-3"
          onClick={onStartCalling}
        >
          {isCalling ? (
            <>
              <span className="h-3 w-3 rounded-full bg-primary-foreground animate-pulse" />
              Stop Calling
            </>
          ) : (
            <>
              <Phone className="h-5 w-5" />
              Start Calling
              <span className="ml-auto">→</span>
            </>
          )}
        </Button>
      </div>

      <div className="mt-auto pt-8">
        <div className="bg-accent rounded-xl p-5 border border-border">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Activity className="h-4 w-4 text-primary" />
            </div>
            <span className="font-semibold text-sm">Live Status Tracking</span>
          </div>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Watch call progress, outcomes, and notes as your agent works through
            the list.
          </p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
