import { useSubAccount } from "@/hooks/useSubAccount";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2 } from "lucide-react";

export function AccountSwitcher({ collapsed }: { collapsed: boolean }) {
  const { subAccounts, activeSubAccountId, setActiveSubAccountId, agency } = useSubAccount();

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
      <Select value={activeSubAccountId || ""} onValueChange={setActiveSubAccountId}>
        <SelectTrigger className="h-8 text-xs">
          <SelectValue placeholder="Select account" />
        </SelectTrigger>
        <SelectContent>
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
