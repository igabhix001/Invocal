import { useEffect, useState, useCallback, useMemo } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useAdmin } from "@/hooks/useAdmin";
import { useSubAccount } from "@/hooks/useSubAccount";
import {
  LayoutDashboard, Users, History, Megaphone, PhoneCall, Settings,
  BarChart3, Bot, FileText, Radio, Mail, Calendar, MessageSquare,
  Building2, ShieldAlert, CreditCard, ScrollText, UserPlus,
} from "lucide-react";

const workspaceRoutes = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Contacts", path: "/", icon: Users },
  { label: "Call History", path: "/call-history", icon: History },
  { label: "Campaigns", path: "/campaigns", icon: Megaphone },
  { label: "Call Queue", path: "/call-queue", icon: PhoneCall },
  { label: "Active Calls", path: "/active-calls", icon: Radio },
  { label: "Analytics", path: "/analytics", icon: BarChart3 },
  { label: "AI Voice Agent", path: "/retell", icon: Bot },
  { label: "Email Templates", path: "/email-templates", icon: Mail },
  { label: "SMS Texting", path: "/sms", icon: MessageSquare },
  { label: "Calendar", path: "/calendar", icon: Calendar },
  { label: "Settings", path: "/settings", icon: Settings },
  { label: "Organization Settings", path: "/organization-settings", icon: Settings },
];

const agencyRoutes = [
  { label: "Agency Overview", path: "/agency", icon: Building2 },
  { label: "Sub-Accounts / Clients", path: "/agency/accounts", icon: Users },
];

const adminRoutes = [
  { label: "Super Admin Platform", path: "/admin", icon: ShieldAlert },
  { label: "Global User Directory", path: "/admin/team", icon: UserPlus },
  { label: "Call Scripts", path: "/admin/scripts", icon: FileText },
  { label: "Platform Billing", path: "/admin/billing", icon: CreditCard },
  { label: "Platform Audit Log", path: "/admin/audit-log", icon: ScrollText },
];

const CommandPalette = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isAdmin } = useAdmin();
  const { isAgencyOwner, activeSubAccountId } = useSubAccount();

  const routes = useMemo(() => {
    if (!user) return [];
    if (isAdmin) return adminRoutes;
    if (isAgencyOwner) {
      return activeSubAccountId ? [...agencyRoutes, ...workspaceRoutes] : agencyRoutes;
    }
    return workspaceRoutes;
  }, [user, isAdmin, isAgencyOwner, activeSubAccountId]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const go = useCallback(
    (path: string) => {
      navigate(path);
      setOpen(false);
    },
    [navigate]
  );

  if (!user) return null;

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search pages…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Navigation">
          {routes.map((r) => (
            <CommandItem key={r.path} onSelect={() => go(r.path)} className="gap-2 cursor-pointer">
              <r.icon className="h-4 w-4 text-muted-foreground" />
              {r.label}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
};

export default CommandPalette;
