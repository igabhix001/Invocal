import { useEffect, useState, useCallback } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, History, Megaphone, PhoneCall, Settings,
  BarChart3, Bot, FileText, Radio, Mail, Calendar, MessageSquare,
} from "lucide-react";

const routes = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Contacts", path: "/", icon: Users },
  { label: "Call History", path: "/call-history", icon: History },
  { label: "Campaigns", path: "/campaigns", icon: Megaphone },
  { label: "Call Queue", path: "/call-queue", icon: PhoneCall },
  { label: "Active Calls", path: "/active-calls", icon: Radio },
  { label: "Analytics", path: "/analytics", icon: BarChart3 },
  { label: "AI Agents", path: "/ai-agents", icon: Bot },
  { label: "Call Scripts", path: "/admin/scripts", icon: FileText },
  { label: "Email Templates", path: "/email-templates", icon: Mail },
  { label: "SMS Texting", path: "/sms", icon: MessageSquare },
  { label: "Calendar", path: "/calendar", icon: Calendar },
  { label: "Settings", path: "/settings", icon: Settings },
];

const CommandPalette = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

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
