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
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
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

const coreOps = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Contacts", url: "/", icon: Users },
  { title: "Campaigns", url: "/campaigns", icon: Megaphone },
  { title: "Call History", url: "/call-history", icon: History },
  { title: "Call Queue", url: "/call-queue", icon: PhoneCall },
  { title: "Active Calls", url: "/active-calls", icon: Radio },
  { title: "Call Scripts", url: "/admin/scripts", icon: FileText },
  { title: "Voicemail Drops", url: "/voicemail-drops", icon: Voicemail },
  { title: "Voicemail Inbox", url: "/voicemail-inbox", icon: Mic },
  { title: "Missed Calls", url: "/missed-calls", icon: PhoneForwarded },
  { title: "Warm Transfer", url: "/warm-transfer", icon: PhoneForwarded },
  { title: "Ring Groups", url: "/ring-groups", icon: CircleDot },
  { title: "Agent Status", url: "/agent-availability", icon: Wifi },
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

const adminNav = [
  { title: "Admin", url: "/admin", icon: Shield },
  { title: "Team Members", url: "/admin/team", icon: UserPlus },
  { title: "Roles & Permissions", url: "/admin/roles", icon: Lock },
  { title: "Training", url: "/training", icon: GraduationCap },
  { title: "Integrations", url: "/admin/integrations", icon: Puzzle },
  { title: "Billing", url: "/admin/billing", icon: CreditCard },
  { title: "Settings", url: "/settings", icon: Settings },
  { title: "Audit Log", url: "/admin/audit-log", icon: ScrollText },
];

const agencyNav = [
  { title: "Agency Overview", url: "/agency", icon: Building2 },
  { title: "Sub-Accounts", url: "/agency/accounts", icon: Users },
];

type NavSection = { label: string; items: typeof coreOps };

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { isAdmin } = useAdmin();
  const { signOut } = useAuth();
  const { agency, isAgencyOwner } = useSubAccount();
  const { logoUrl, logoDarkUrl, brandName } = useBranding();
  const { theme } = useTheme();
  const currentLogo = theme === "dark" ? logoDarkUrl : logoUrl;

  const sections: NavSection[] = [];

  if (agency && isAgencyOwner) {
    sections.push({ label: "Agency", items: agencyNav });
  }

  const ThemeToggle = ({ collapsed }: { collapsed: boolean }) => {
    const { theme, setTheme } = useTheme();
    const isDark = theme === "dark";
    return (
      <Button
        variant="ghost"
        size={collapsed ? "icon" : "sm"}
        className={`w-full ${collapsed ? "" : "justify-start"} text-muted-foreground hover:text-foreground`}
        onClick={() => setTheme(isDark ? "light" : "dark")}
      >
        {isDark ? <Sun className={`h-4 w-4 ${collapsed ? "" : "mr-2"}`} /> : <Moon className={`h-4 w-4 ${collapsed ? "" : "mr-2"}`} />}
        {!collapsed && <span>{isDark ? "Light Mode" : "Dark Mode"}</span>}
      </Button>
    );
  };

  sections.push(
    { label: "Core Operations", items: coreOps },
    { label: "Lead Management", items: leadMgmt },
    { label: "Communication & AI", items: commAi },
    { label: "Reporting", items: reportingNav },
  );

  if (isAdmin) {
    sections.push({ label: "Administration", items: adminNav });
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        {/* Brand */}
        <div className={`flex flex-col items-center justify-center px-4 pt-5 pb-2`}>
          <img
            src={currentLogo}
            alt="Logo"
            className={`object-contain rounded-lg ${collapsed ? "h-8 w-8" : "h-14 w-auto"}`}
          />
          {!collapsed && (
            <span className="mt-1.5 text-sm font-semibold text-foreground truncate max-w-[180px]">
              {brandName}
            </span>
          )}
        </div>

        {/* Account Switcher */}
        {agency && <AccountSwitcher collapsed={collapsed} />}

        {sections.map((section) => (
          <SidebarGroup key={section.label}>
            <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        end={item.url === "/"}
                        className="hover:bg-muted/50"
                        activeClassName="bg-muted text-primary font-medium"
                      >
                        <item.icon className="mr-2 h-4 w-4" />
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

      <SidebarFooter className="p-2 space-y-1">
        <BrandedFooter collapsed={collapsed} className="pb-1" />
        <ThemeToggle collapsed={collapsed} />
        <Button
          variant="ghost"
          size={collapsed ? "icon" : "sm"}
          className={`w-full ${collapsed ? "" : "justify-start"} text-muted-foreground hover:text-foreground`}
          onClick={signOut}
        >
          <LogOut className={`h-4 w-4 ${collapsed ? "" : "mr-2"}`} />
          {!collapsed && <span>Sign Out</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
