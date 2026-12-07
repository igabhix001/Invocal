import { useBranding } from "@/hooks/useBranding";
import { BrandedFooter } from "@/components/BrandedFooter";
import {
  Phone,
  BarChart3,
  Settings,
  Shield,
  LogOut,
  Users,
  FileText,
  Bot,
  Brain,
  LayoutDashboard,
  Megaphone,
  ListOrdered,
  History,
  Mic,
  PhoneForwarded,
  Voicemail,
  PhoneCall,
  Radio,
  List,
  Tag,
  Ban,
  Star,
  Flame,
  MessageSquare,
  Mail,
  Calendar,
  Clock,
  GitBranch,
  Zap,
  GraduationCap,
  PieChart,
  Trophy,
  Target,
  UserPlus,
  Lock,
  Puzzle,
  CreditCard,
  ScrollText,
  Building2,
  CircleDot,
  Wifi,
  Moon,
  Sun,
  Palette,
  ShieldAlert
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAdmin } from "@/hooks/useAdmin";
import { useAuth } from "@/hooks/useAuth";
import { useSubAccount } from "@/hooks/useSubAccount";
import { AccountSwitcher } from "@/components/AccountSwitcher";
import { useTheme } from "next-themes";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

const agencyNav = [
  { title: "Agency Overview", url: "/agency", icon: Building2 },
  { title: "Sub-Accounts / Clients", url: "/agency/accounts", icon: Users },
  { title: "White-Label Brand", url: "/agency?tab=branding", icon: Palette },
];

const superAdminNav = [
  { title: "Super Admin Platform", url: "/admin", icon: ShieldAlert },
  { title: "Global User Directory", url: "/admin/team", icon: UserPlus },
  { title: "Call Scripts", url: "/admin/scripts", icon: FileText },
  { title: "Platform Integrations", url: "/admin/integrations", icon: Puzzle },
  { title: "Roles & Permissions", url: "/admin/roles", icon: Lock },
  { title: "Platform Billing", url: "/admin/billing", icon: CreditCard },
  { title: "Platform Audit Log", url: "/admin/audit-log", icon: ScrollText },
];

const coreOps = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Contacts", url: "/", icon: Users },
  { title: "Campaigns", url: "/campaigns", icon: Megaphone },
  { title: "Call History", url: "/call-history", icon: History },
  { title: "Call Queue", url: "/call-queue", icon: PhoneCall },
  { title: "Active Calls", url: "/active-calls", icon: Radio },
  { title: "Voicemail Drops", url: "/voicemail-drops", icon: Voicemail },
  { title: "Warm Transfer", url: "/warm-transfer", icon: PhoneForwarded },
];

const leadMgmt = [
  { title: "Warm Leads", url: "/warm-leads", icon: Flame },
  { title: "Lists", url: "/lists", icon: List },
  { title: "Tags", url: "/tags", icon: Tag },
  { title: "DNC List", url: "/dnc-list", icon: Ban },
  { title: "Lead Scoring", url: "/lead-scoring", icon: Star },
];

const commAi = [
  { title: "SMS / Texting", url: "/sms", icon: MessageSquare },
  { title: "SMS Sequences", url: "/sms/sequences", icon: ListOrdered },
  { title: "Email Templates", url: "/email-templates", icon: Mail },
  { title: "Calendar", url: "/calendar", icon: Calendar },
  { title: "Follow-Ups", url: "/follow-ups", icon: Clock },
  { title: "AI Voice Agent", url: "/retell", icon: Bot },
  { title: "Workflows", url: "/workflows", icon: GitBranch },
  { title: "Triggers", url: "/triggers", icon: Zap },
];

const reportingNav = [
  { title: "Analytics", url: "/analytics", icon: BarChart3 },
  { title: "Conv. Intelligence", url: "/conversation-intelligence", icon: Brain },
  { title: "Reports", url: "/reports", icon: PieChart },
  { title: "Leaderboard", url: "/leaderboard", icon: Trophy },
  { title: "Conversions", url: "/conversions", icon: Target },
];

type NavSection = { label: string; items: typeof coreOps };

export function AppSidebar({ context = "workspace" }: { context?: "workspace" | "agency" | "admin" }) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { isAdmin } = useAdmin();
  const { signOut } = useAuth();
  const { logoUrl, logoDarkUrl, brandName } = useBranding();
  const { theme, setTheme } = useTheme();
  const currentLogo = theme === "dark" ? logoDarkUrl : logoUrl;

  const isSuperAdminView = context === "admin";
  const isAgencyView = context === "agency";

  const sections: NavSection[] = [];

  // Super Admin view ONLY shows super admin controls
  if (isSuperAdminView && isAdmin) {
    sections.push({ label: "Super Admin Control", items: superAdminNav });
  } 
  // Agency view ONLY shows agency management
  else if (isAgencyView) {
    sections.push({ label: "Agency & Workspaces", items: agencyNav });
  } 
  // Default workspace view shows everything else
  else {
    sections.push(
      { label: "Core Operations", items: coreOps },
      { label: "Lead Management", items: leadMgmt },
      { label: "Communication & AI", items: commAi },
      { label: "Reporting", items: reportingNav }
    );
  }

  return (
    <Sidebar collapsible="icon" className="border-r border-border/80 bg-sidebar transition-all duration-200">
      <SidebarContent>
        {/* Brand Header */}
        <div className="flex flex-col items-center justify-center px-4 pt-4 pb-2 border-b border-border/40">
          {currentLogo && !collapsed ? (
            <img src={currentLogo} alt={brandName} className="h-8 w-auto object-contain" />
          ) : collapsed ? (
            <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-sm">
              VA
            </div>
          ) : (
            <div className="flex flex-col items-start w-full px-1">
              <h1 className="text-base font-bold bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 bg-clip-text text-transparent tracking-tight">
                {brandName || "Voice Telecalling AI"}
              </h1>
              <p className="text-[10px] text-muted-foreground font-medium">
                Enterprise Multi-Tenant AI Platform
              </p>
            </div>
          )}
        </div>

        {/* Tenant / Account Switcher (Hidden in Super Admin view) */}
        {!isSuperAdminView && <AccountSwitcher collapsed={collapsed} />}

        {/* Navigation Sections */}
        {sections.map((section) => (
          <SidebarGroup key={section.label} className="py-1.5">
            <SidebarGroupLabel className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider px-3">
              {section.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        end={item.url === "/"}
                        className="hover:bg-accent/60 transition-colors text-xs font-medium"
                        activeClassName="bg-primary/10 text-primary font-semibold border-r-2 border-primary"
                      >
                        <item.icon className="mr-2 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                        {!collapsed && <span>{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-border/40 p-3 space-y-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="w-full justify-start text-xs text-muted-foreground hover:text-foreground"
        >
          {theme === "dark" ? <Sun className="mr-2 h-4 w-4 text-amber-500" /> : <Moon className="mr-2 h-4 w-4 text-indigo-500" />}
          {!collapsed && <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>}
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={signOut}
          className="w-full justify-start text-xs text-muted-foreground hover:text-destructive"
        >
          <LogOut className="mr-2 h-4 w-4" />
          {!collapsed && <span>Sign Out</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
