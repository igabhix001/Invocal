import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";

interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

import * as React from "react";

const DashboardLayout = React.forwardRef<HTMLDivElement, DashboardLayoutProps>(
  ({ children, title, subtitle, actions }, ref) => {
    return (
      <SidebarProvider>
        <div ref={ref} className="min-h-screen flex w-full">
          <AppSidebar />
          <div className="flex-1 flex flex-col min-w-0">
            <header className="h-14 flex items-center gap-3 border-b border-border px-4 bg-card shrink-0">
              <SidebarTrigger className="shrink-0" />
              {title && (
                <div className="flex-1 min-w-0">
                  <h1 className="text-base font-bold font-display truncate">{title}</h1>
                  {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
                </div>
              )}
              {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
            </header>
            <main className="flex-1 flex flex-col overflow-hidden">
              {children}
            </main>
          </div>
        </div>
      </SidebarProvider>
    );
  }
);
DashboardLayout.displayName = "DashboardLayout";

export default DashboardLayout;
