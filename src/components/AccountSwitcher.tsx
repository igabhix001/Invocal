import { useState } from "react";
import { useSubAccount } from "@/hooks/useSubAccount";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectSeparator } from "@/components/ui/select";
import { Building2, Plus, ShieldCheck, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

export function AccountSwitcher({ collapsed }: { collapsed?: boolean }) {
  const { subAccounts, activeSubAccountId, setActiveSubAccountId, agency, isAgencyOwner, createAgency, createSubAccount } = useSubAccount();
  const [agencyModalOpen, setAgencyModalOpen] = useState(false);
  const [subAccountModalOpen, setSubAccountModalOpen] = useState(false);
  const [agencyName, setAgencyName] = useState("");
  const [subAccountName, setSubAccountName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleCreateAgency = async () => {
    if (!agencyName.trim()) return;
    setIsSubmitting(true);
    try {
      const newAgency = await createAgency(agencyName.trim());
      if (newAgency) {
        toast.success(`Agency "${agencyName}" created! Now add your first sub-account.`);
        setAgencyName("");
        setAgencyModalOpen(false);
        setSubAccountModalOpen(true);
      } else {
        toast.error("Failed to create agency.");
      }
    } catch (e: any) {
      toast.error(e?.message || "Error creating agency.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateSubAccount = async () => {
    if (!subAccountName.trim()) return;
    setIsSubmitting(true);
    try {
      const newSub = await createSubAccount(subAccountName.trim());
      if (newSub) {
        toast.success(`Sub-account "${subAccountName}" created and activated!`);
        setSubAccountName("");
        setSubAccountModalOpen(false);
      } else {
        toast.error("Failed to create sub-account.");
      }
    } catch (e: any) {
      toast.error(e?.message || "Error creating sub-account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // State 1: No agency created yet -> Show "+ Setup Agency" button
  if (!agency) {
    if (collapsed) {
      return (
        <Button
          variant="ghost"
          size="icon"
          title="Setup Agency"
          onClick={() => setAgencyModalOpen(true)}
          className="h-8 w-8 text-muted-foreground hover:text-primary shrink-0"
        >
          <Building2 className="h-4 w-4" />
        </Button>
      );
    }

    return (
      <>
        <div className="px-1 py-1 w-full overflow-hidden">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAgencyModalOpen(true)}
            className="w-full justify-start text-[11px] h-7 px-2 border-dashed border-primary/40 text-primary bg-primary/5 hover:bg-primary/10 transition-colors truncate"
          >
            <Plus className="h-3 w-3 mr-1 shrink-0" />
            <span className="truncate">+ Setup Agency</span>
          </Button>
        </div>

        {/* Create Agency Dialog */}
        <Dialog open={agencyModalOpen} onOpenChange={setAgencyModalOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                <span>Create Your Agency</span>
              </DialogTitle>
              <DialogDescription>
                Agency mode lets you manage multiple sub-accounts/clients with isolated data, custom branding, and team members.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <Label>Agency Name</Label>
              <Input
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                placeholder="e.g. Acmo Digital Agency"
                onKeyDown={(e) => e.key === 'Enter' && handleCreateAgency()}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAgencyModalOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateAgency} disabled={!agencyName.trim() || isSubmitting}>
                {isSubmitting ? "Creating..." : "Create Agency"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // State 2: Collapsed view
  if (collapsed) {
    return (
      <div className="flex justify-center px-2 py-1.5" title={`${agency.name} (${subAccounts.length} Sub-Accounts)`}>
        <div className="h-7 w-7 rounded bg-primary/10 flex items-center justify-center text-primary font-bold text-xs border border-primary/20 shrink-0">
          {agency.name.substring(0, 2).toUpperCase()}
        </div>
      </div>
    );
  }

  // State 3: Agency exists -> Full account selector dropdown
  return (
    <>
      <div className="px-1 py-1 w-full overflow-hidden">
        <Select
          value={activeSubAccountId || "__all__"}
          onValueChange={(v) => {
            if (v === "__new__") {
              setSubAccountModalOpen(true);
            } else if (v === "__agency__") {
              navigate("/agency");
            } else {
              setActiveSubAccountId(v === "__all__" ? null : v);
            }
          }}
        >
          <SelectTrigger className="h-7 text-xs bg-background border-border/80 shadow-2xs font-medium w-full overflow-hidden truncate">
            <SelectValue placeholder="Select Account" />
          </SelectTrigger>
          <SelectContent>
            <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase border-b border-border/60 mb-1 flex items-center justify-between">
              <span className="truncate max-w-[120px]">{agency.name}</span>
              <ShieldCheck className="h-3 w-3 text-emerald-500 shrink-0" />
            </div>

            {isAgencyOwner && (
              <SelectItem value="__all__" className="text-xs font-medium cursor-pointer">
                🏢 All Accounts (Agency View)
              </SelectItem>
            )}

            {subAccounts.map((sa) => (
              <SelectItem key={sa.id} value={sa.id} className="text-xs cursor-pointer">
                📌 {sa.name}
              </SelectItem>
            ))}

            <SelectSeparator />

            {isAgencyOwner && (
              <>
                <SelectItem value="__new__" className="text-xs text-primary font-medium cursor-pointer">
                  <span className="flex items-center gap-1">
                    <Plus className="h-3.5 w-3.5" />
                    <span>+ New Sub-Account</span>
                  </span>
                </SelectItem>
                <SelectItem value="__agency__" className="text-xs text-muted-foreground cursor-pointer">
                  <span className="flex items-center justify-between w-full">
                    <span>Manage Agency</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </SelectItem>
              </>
            )}
          </SelectContent>
        </Select>
      </div>

      {/* Create Sub-Account Dialog */}
      <Dialog open={subAccountModalOpen} onOpenChange={setSubAccountModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Sub-Account</DialogTitle>
            <DialogDescription>
              Sub-accounts have isolated leads, campaigns, calls, and brand settings under <strong>{agency.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label>Sub-Account / Client Name</Label>
            <Input
              value={subAccountName}
              onChange={(e) => setSubAccountName(e.target.value)}
              placeholder="e.g. West Coast Branch / Client B"
              onKeyDown={(e) => e.key === 'Enter' && handleCreateSubAccount()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubAccountModalOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateSubAccount} disabled={!subAccountName.trim() || isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Sub-Account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
