import * as React from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import NotificationCenter from "@/components/NotificationCenter";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { AccountSwitcher } from "@/components/AccountSwitcher";
import { useTheme } from "next-themes";
import { Sun, Moon, Search, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocation, useNavigate } from "react-router-dom";
import { useSubAccount } from "@/hooks/useSubAccount";
import { useAdmin } from "@/hooks/useAdmin";

interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

const DashboardLayoutInner = (
  { children, title, subtitle, actions }: DashboardLayoutProps,
  ref: React.Ref<HTMLDivElement>,
) => {
  useDocumentTitle(title ?? "");
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAgencyOwner, agency, subAccounts } = useSubAccount();
  const { isAdmin } = useAdmin();

  const isSuperAdminView = location.pathname.startsWith("/admin");
  const isAgencyView = location.pathname === "/agency" || location.pathname.startsWith("/agency/");

  const showAgencyTab = isAgencyOwner || (!agency && subAccounts.length === 0 && !isAdmin);

  // Determine top tabs based on current shell context
  const tabs = [];
  if (!isSuperAdminView && !isAgencyView) {
    tabs.push(
      { label: "Dashboard", path: "/dashboard" },
      { label: "Contacts", path: "/" },
      { label: "Campaigns", path: "/campaigns" }
    );
    if (showAgencyTab) {
      tabs.push({ label: "Agency", path: "/agency" });
    }
  } else if (isAgencyView) {
    // Agency Owner can navigate back to their active sub-account workspace if they have one
    if (subAccounts.length > 0) {
      tabs.push({ label: "Go To Workspace", path: "/dashboard" });
    }
  } else if (isSuperAdminView) {
    tabs.push({ label: "Go To Platform", path: "/admin" });
  }

  return (
    <div ref={ref} className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden bg-background">
      {/* Top Mac-style Clean Header */}
      <header className="h-14 flex items-center justify-between gap-2 border-b border-border/80 px-3 sm:px-4 bg-card/90 backdrop-blur-md shrink-0 z-20">
        
        {/* Left Side: Sidebar Toggle + Title Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0 overflow-hidden">
          <SidebarTrigger className="shrink-0 h-8 w-8 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" />

          {/* Mac Window Dots */}
          <div className="hidden xl:flex items-center gap-1.5 shrink-0 pr-2 border-r border-border/40">
            <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
          </div>

          {/* Quick Page Title Breadcrumb */}
          {title && (
            <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
              <span className="text-xs text-muted-foreground font-medium hidden sm:inline shrink-0">Workspace</span>
              <ChevronRight className="h-3 w-3 text-muted-foreground/50 hidden sm:inline shrink-0" />
              <h1 className="text-xs sm:text-sm font-semibold text-foreground truncate">{title}</h1>
            </div>
          )}

          {/* Nav Tabs - Only shown on large screens where there's plenty of space */}
          <div className="hidden 2xl:flex items-center gap-1 ml-4 bg-muted/40 p-0.5 rounded-md border border-border/40 shrink-0">
            {tabs.map((tab) => {
              const active = location.pathname === tab.path || (tab.path !== "/" && location.pathname.startsWith(tab.path));
              return (
                <button
                  key={tab.path}
                  onClick={() => navigate(tab.path)}
                  className={`text-[11px] px-2.5 py-0.5 rounded font-medium transition-all ${
                    active
                      ? "bg-background text-foreground shadow-2xs border border-border/60"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side: Account Switcher, Search, Actions, Theme Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          
          {/* Tenant / Account Switcher Header Dropdown */}
          {!isSuperAdminView && (
            <div className="hidden md:block w-40 sm:w-44 shrink-0">
              <AccountSwitcher />
            </div>
          )}

          {/* Page-Specific Action Buttons (e.g. Export, Import, Start Calling) */}
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto max-w-[50vw] sm:max-w-none">
            {actions}
          </div>

          {/* Theme Toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            title="Toggle light/dark theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
          </Button>

          <NotificationCenter />
        </div>
      </header>

      {/* Main Responsive Body Container */}
      <main id="main-content" className="flex-1 overflow-y-auto min-w-0 bg-background/40" role="main">
        {children}
      </main>
    </div>
  );
};

const DashboardLayout = React.forwardRef<HTMLDivElement, DashboardLayoutProps>(DashboardLayoutInner);
DashboardLayout.displayName = "DashboardLayout";

export default DashboardLayout;
