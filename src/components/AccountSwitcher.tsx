import { useSubAccount } from "@/hooks/useSubAccount";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2 } from "lucide-react";

export function AccountSwitcher({ collapsed }: { collapsed: boolean }) {
  const { subAccounts, activeSubAccountId, setActiveSubAccountId, agency, isAgencyOwner } = useSubAccount();

  if (!agency || subAccounts.length === 0) return null;

  if (collapsed) {
    return (
      <div className="flex justify-center px-2 py-1.5">
        <div className="h-7 w-7 rounded bg-primary/10 flex items-center justify-center">
          <Building2 className="h-3.5 w-3.5 text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="px-3 py-1.5">
      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">Account</p>
      <Select value={activeSubAccountId || "__all__"} onValueChange={(v) => setActiveSubAccountId(v === "__all__" ? null : v)}>
        <SelectTrigger className="h-8 text-xs">
          <SelectValue placeholder="Select account" />
        </SelectTrigger>
        <SelectContent>
          {isAgencyOwner && (
            <SelectItem value="__all__" className="text-xs font-medium">
              All Accounts
            </SelectItem>
          )}
          {subAccounts.map((sa) => (
            <SelectItem key={sa.id} value={sa.id} className="text-xs">
              {sa.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
