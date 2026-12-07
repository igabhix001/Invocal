import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useSubAccount } from "@/hooks/useSubAccount";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { Plus, Search, ArrowRight, Ban, Trash2, RefreshCw, AlertTriangle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const SubAccountsList = () => {
  const { subAccounts, isAgencyOwner, createSubAccount, setActiveSubAccountId, refreshSubAccounts } = useSubAccount();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");

  // Lifecycle Dialog State
  const [targetAccount, setTargetAccount] = useState<any | null>(null);
  const [lifecycleAction, setLifecycleAction] = useState<"suspend" | "unsuspend" | "delete" | null>(null);
  const [deleteMode, setDeleteMode] = useState<"reassign" | "soft_delete">("reassign");
  const [targetReassignId, setTargetReassignId] = useState<string>("");
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filtered = subAccounts.filter((sa) =>
    sa.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreate = async () => {
    if (!newName.trim()) return;
    const sa = await createSubAccount(newName.trim());
    if (sa) {
      toast.success("Sub-account created");
      setCreateOpen(false);
      setNewName("");
    } else {
      toast.error("Failed to create sub-account");
    }
  };

  const handleExecuteLifecycle = async () => {
    if (!targetAccount || !lifecycleAction || !reason.trim() || !user) return;
    setIsSubmitting(true);

    try {
      if (lifecycleAction === "suspend") {
        await supabase.from("sub_accounts").update({ status: "suspended" }).eq("id", targetAccount.id);
        await supabase.from("admin_audit_trail").insert({
          actor_id: user.id,
          actor_role: "agency_owner",
          target_id: targetAccount.id,
          target_type: "sub_account",
          action: "suspend",
          reason: reason.trim(),
          metadata: { name: targetAccount.name },
        });
        toast.success(`Sub-account "${targetAccount.name}" suspended.`);
      } else if (lifecycleAction === "unsuspend") {
        await supabase.from("sub_accounts").update({ status: "active" }).eq("id", targetAccount.id);
        await supabase.from("admin_audit_trail").insert({
          actor_id: user.id,
          actor_role: "agency_owner",
          target_id: targetAccount.id,
          target_type: "sub_account",
          action: "restore",
          reason: reason.trim(),
          metadata: { name: targetAccount.name },
        });
        toast.success(`Sub-account "${targetAccount.name}" reactivated.`);
      } else if (lifecycleAction === "delete") {
        if (deleteMode === "reassign" && targetReassignId) {
          // Reassign all leads, calls, campaigns, contact lists to target sub-account
          await Promise.all([
            supabase.from("leads").update({ sub_account_id: targetReassignId }).eq("sub_account_id", targetAccount.id),
            supabase.from("calls").update({ sub_account_id: targetReassignId }).eq("sub_account_id", targetAccount.id),
            supabase.from("campaigns").update({ sub_account_id: targetReassignId }).eq("sub_account_id", targetAccount.id),
            supabase.from("contact_lists").update({ sub_account_id: targetReassignId }).eq("sub_account_id", targetAccount.id),
          ]);

          await supabase.from("sub_accounts").update({ status: "soft_deleted", deleted_at: new Date().toISOString() }).eq("id", targetAccount.id);

          await supabase.from("admin_audit_trail").insert({
            actor_id: user.id,
            actor_role: "agency_owner",
            target_id: targetAccount.id,
            target_type: "sub_account",
            action: "reassign_data",
            reason: reason.trim(),
            metadata: { from_id: targetAccount.id, to_id: targetReassignId, name: targetAccount.name },
          });

          toast.success(`Data reassigned to selected operator & sub-account soft-deleted.`);
        } else {
          // Soft delete data
          await supabase.from("sub_accounts").update({ status: "soft_deleted", deleted_at: new Date().toISOString() }).eq("id", targetAccount.id);
          await supabase.from("admin_audit_trail").insert({
            actor_id: user.id,
            actor_role: "agency_owner",
            target_id: targetAccount.id,
            target_type: "sub_account",
            action: "soft_delete",
            reason: reason.trim(),
            metadata: { name: targetAccount.name },
          });

          toast.success(`Sub-account "${targetAccount.name}" soft-deleted with 30-day retention.`);
        }
      }

      setTargetAccount(null);
      setLifecycleAction(null);
      setReason("");
      refreshSubAccounts();
    } catch (e: any) {
      toast.error(e.message || "Failed to execute action");
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchInto = (id: string) => {
    setActiveSubAccountId(id);
    navigate("/dashboard");
  };

  return (
    <DashboardLayout title="Sub-Accounts / Clients" subtitle="Manage operators, tenant data isolation, and account lifecycles">
      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="relative max-w-xs flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-8 h-9 text-xs" placeholder="Search accounts…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>

          {isAgencyOwner && (
            <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> New Sub-Account
            </Button>
          )}
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sub-Account Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((sa) => (
                  <TableRow key={sa.id} className="cursor-pointer" onClick={() => navigate(`/agency/accounts/${sa.id}`)}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        <span>{sa.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {sa.status === "active" && <Badge className="bg-emerald-500 text-white">Active</Badge>}
                      {sa.status === "suspended" && <Badge variant="destructive">Suspended</Badge>}
                      {sa.status === "soft_deleted" && <Badge variant="outline" className="text-rose-500">Soft-Deleted</Badge>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(sa.created_at).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right space-x-1" onClick={(e) => e.stopPropagation()}>
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => switchInto(sa.id)}>
                        <span>Open</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>

                      {isAgencyOwner && (
                        <>
                          {sa.status === "active" ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs text-amber-500 hover:text-amber-600"
                              onClick={() => { setTargetAccount(sa); setLifecycleAction("suspend"); }}
                            >
                              Suspend
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs text-emerald-500"
                              onClick={() => { setTargetAccount(sa); setLifecycleAction("unsuspend"); }}
                            >
                              Reactivate
                            </Button>
                          )}

                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs text-destructive hover:text-destructive/80"
                            onClick={() => { setTargetAccount(sa); setLifecycleAction("delete"); }}
                          >
                            Delete
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No sub-accounts found</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>New Sub-Account / Client</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <Label>Sub-Account Name *</Label>
            <Input placeholder="e.g. West Coast Branch / Client B" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newName.trim()}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Lifecycle Action Dialog (Suspend vs Delete with Reassign) */}
      <Dialog open={!!targetAccount} onOpenChange={() => setTargetAccount(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <span>Manage Sub-Account: {targetAccount?.name}</span>
            </DialogTitle>
            <DialogDescription>
              {lifecycleAction === "suspend" && "Suspension locks operator logins for this sub-account. Data remains intact and visible to agency owner."}
              {lifecycleAction === "unsuspend" && "Reactivate operator logins for this sub-account."}
              {lifecycleAction === "delete" && "Choose whether to reassign campaign data to another operator or soft-delete with 30-day retention."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {lifecycleAction === "delete" && (
              <div className="space-y-3">
                <Label className="font-semibold">Data Handling Mode *</Label>
                <RadioGroup value={deleteMode} onValueChange={(v: any) => setDeleteMode(v)}>
                  <div className="flex items-start space-x-2 border p-2.5 rounded-md">
                    <RadioGroupItem value="reassign" id="r1" className="mt-1" />
                    <div>
                      <label htmlFor="r1" className="text-xs font-semibold block cursor-pointer">
                        Reassign Data to Another Sub-Account (Default & Recommended)
                      </label>
                      <p className="text-[11px] text-muted-foreground">Keep campaign leads, calls, and contact lists by transferring them to an active operator.</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-2 border p-2.5 rounded-md">
                    <RadioGroupItem value="soft_delete" id="r2" className="mt-1" />
                    <div>
                      <label htmlFor="r2" className="text-xs font-semibold block cursor-pointer">
                        Soft Delete Data (30-day Retention)
                      </label>
                      <p className="text-[11px] text-muted-foreground">Flag as deleted. Data remains retrievable for 30 days before permanent hard purge.</p>
                    </div>
                  </div>
                </RadioGroup>

                {deleteMode === "reassign" && (
                  <div className="space-y-1 pt-1">
                    <Label className="text-xs font-medium">Target Operator Sub-Account *</Label>
                    <Select value={targetReassignId} onValueChange={setTargetReassignId}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Select target account..." />
                      </SelectTrigger>
                      <SelectContent>
                        {subAccounts
                          .filter((sa) => sa.id !== targetAccount?.id)
                          .map((sa) => (
                            <SelectItem key={sa.id} value={sa.id} className="text-xs">
                              {sa.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs font-medium">Mandatory Audit Reason *</Label>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Account restructured / Contract ended"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTargetAccount(null)}>Cancel</Button>
            <Button
              variant={lifecycleAction === "delete" ? "destructive" : "default"}
              onClick={handleExecuteLifecycle}
              disabled={!reason.trim() || (lifecycleAction === "delete" && deleteMode === "reassign" && !targetReassignId) || isSubmitting}
            >
              {isSubmitting ? "Processing..." : "Confirm Action"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default SubAccountsList;
