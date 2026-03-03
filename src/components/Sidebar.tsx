import { Phone, Activity, Bot, LogOut, Settings, BarChart3, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useAdmin } from "@/hooks/useAdmin";

interface SidebarProps {
  onStartCalling: () => void;
  isCalling: boolean;
  onSignOut?: () => void;
}

const Sidebar = ({ onStartCalling, isCalling, onSignOut }: SidebarProps) => {
  const navigate = useNavigate();
  const { isAdmin } = useAdmin();

  return (
    <aside className="w-full md:w-[320px] md:min-h-screen bg-sidebar-dark flex flex-col justify-between p-6 md:p-8 border-b md:border-b-0 md:border-r border-border">
      <div>
        <div className="flex items-center justify-between mb-8 md:mb-12">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium tracking-wider uppercase text-muted-foreground">
              AI Voice Agent
            </span>
          </div>
          <div className="flex items-center gap-1">
            {isAdmin && (
              <Button variant="ghost" size="icon" onClick={() => navigate("/admin")} title="Admin">
                <Shield className="h-4 w-4" />
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={() => navigate("/analytics")} title="Analytics">
              <BarChart3 className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => navigate("/settings")} title="Settings">
              <Settings className="h-4 w-4" />
            </Button>
            {onSignOut && (
              <Button variant="ghost" size="icon" onClick={onSignOut} title="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <h1 className="text-4xl md:text-5xl font-bold leading-[1.1] mb-4 md:mb-6 font-display text-gradient">
          Outbound
          <br />
          Caller
        </h1>

        <p className="text-muted-foreground text-sm md:text-base leading-relaxed mb-6 md:mb-10 max-w-[260px]">
          Intelligent voice automation that connects with your leads — naturally,
          efficiently, and at scale.
        </p>

        <Button
          variant="cta"
          size="lg"
          className="w-full h-12 md:h-14 rounded-xl text-base gap-3"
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

      <div className="hidden md:block mt-auto pt-8">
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
