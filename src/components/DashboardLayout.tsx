import * as React from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import NotificationCenter from "@/components/NotificationCenter";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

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

  return (
    <SidebarProvider>
      <div ref={ref} className="min-h-screen flex w-full">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center gap-2 border-b border-border px-3 sm:px-4 bg-card shrink-0">
            <SidebarTrigger className="shrink-0" />
            {title && (
              <div className="flex-1 min-w-0">
                <h1 className="text-sm sm:text-base font-bold font-display truncate">{title}</h1>
                {subtitle && <p className="text-[10px] sm:text-xs text-muted-foreground truncate">{subtitle}</p>}
              </div>
            )}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 overflow-x-auto">
              {actions}
              <NotificationCenter />
            </div>
          </header>
          <main id="main-content" className="flex-1 flex flex-col overflow-hidden" role="main">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

const DashboardLayout = React.forwardRef<HTMLDivElement, DashboardLayoutProps>(DashboardLayoutInner);
DashboardLayout.displayName = "DashboardLayout";

export default DashboardLayout;
