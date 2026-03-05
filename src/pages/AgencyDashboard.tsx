import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSubAccount } from "@/hooks/useSubAccount";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Building2, Users, Phone, Plus, ArrowRight, BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { AgencyAnalytics } from "@/components/agency/AgencyAnalytics";

const AgencyDashboard = () => {
  const { agency, subAccounts, isAgencyOwner, createAgency, createSubAccount, refreshSubAccounts, setActiveSubAccountId } = useSubAccount();
  const navigate = useNavigate();
  const [newAgencyName, setNewAgencyName] = useState("");
  const [newSubName, setNewSubName] = useState("");
  const [createAgencyOpen, setCreateAgencyOpen] = useState(false);
  const [createSubOpen, setCreateSubOpen] = useState(false);

  // Aggregate stats
  const { data: stats } = useQuery({
    queryKey: ["agency-stats", agency?.id],
    enabled: !!agency,
    queryFn: async () => {
      const subIds = subAccounts.map((s) => s.id);
      if (subIds.length === 0) return { totalLeads: 0, totalCalls: 0 };

      const [leadsRes, callsRes] = await Promise.all([
        supabase.from("leads").select("id", { count: "exact", head: true }).in("sub_account_id", subIds),
        supabase.from("calls").select("id", { count: "exact", head: true }).in("sub_account_id", subIds),
      ]);

      return {
        totalLeads: leadsRes.count || 0,
        totalCalls: callsRes.count || 0,
      };
    },
  });

  // Per-sub-account lead/call counts
  const { data: perAccountStats } = useQuery({
    queryKey: ["agency-per-account", agency?.id, subAccounts.length],
    enabled: !!agency && subAccounts.length > 0,
    queryFn: async () => {
      const subIds = subAccounts.map((s) => s.id);
      const [leadsRes, callsRes] = await Promise.all([
        supabase.from("leads").select("sub_account_id").in("sub_account_id", subIds),
        supabase.from("calls").select("sub_account_id").in("sub_account_id", subIds),
      ]);
      const leadCounts: Record<string, number> = {};
      const callCounts: Record<string, number> = {};
      (leadsRes.data || []).forEach((r: any) => {
        leadCounts[r.sub_account_id] = (leadCounts[r.sub_account_id] || 0) + 1;
      });
      (callsRes.data || []).forEach((r: any) => {
        callCounts[r.sub_account_id] = (callCounts[r.sub_account_id] || 0) + 1;
      });
      return { leadCounts, callCounts };
    },
  });

  const handleCreateAgency = async () => {
    if (!newAgencyName.trim()) return;
    const ag = await createAgency(newAgencyName.trim());
    if (ag) {
      toast.success("Agency created");
      setCreateAgencyOpen(false);
      setNewAgencyName("");
      refreshSubAccounts();
    } else {
      toast.error("Failed to create agency");
    }
  };

  const handleCreateSub = async () => {
    if (!newSubName.trim()) return;
    const sa = await createSubAccount(newSubName.trim());
    if (sa) {
      toast.success("Sub-account created");
      setCreateSubOpen(false);
      setNewSubName("");
    } else {
      toast.error("Failed to create sub-account");
    }
  };

  const switchInto = (id: string) => {
    setActiveSubAccountId(id);
    navigate("/dashboard");
  };

  if (!agency) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <Building2 className="h-16 w-16 text-muted-foreground" />
          <h2 className="text-xl font-semibold">No Agency Yet</h2>
          <p className="text-muted-foreground text-sm max-w-md text-center">
            Create an agency to manage multiple sub-accounts, each with their own contacts, campaigns, and settings.
          </p>
          <Button onClick={() => setCreateAgencyOpen(true)}>
            <Plus className="h-4 w-4 mr-2" /> Create Agency
          </Button>

          <Dialog open={createAgencyOpen} onOpenChange={setCreateAgencyOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Agency</DialogTitle></DialogHeader>
              <Input placeholder="Agency name" value={newAgencyName} onChange={(e) => setNewAgencyName(e.target.value)} />
              <DialogFooter>
                <Button onClick={handleCreateAgency}>Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{agency.name}</h1>
            <p className="text-sm text-muted-foreground">Agency Overview</p>
          </div>
          {isAgencyOwner && (
            <div className="flex gap-2">
              <Button onClick={() => setCreateSubOpen(true)} size="sm">
                <Plus className="h-4 w-4 mr-1" /> New Sub-Account
              </Button>
              <Button variant="outline" size="sm" onClick={() => navigate("/agency/accounts")}>
                View All Accounts
              </Button>
            </div>
          )}
        </div>

        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview"><Building2 className="h-3.5 w-3.5 mr-1" />Overview</TabsTrigger>
            <TabsTrigger value="analytics"><BarChart3 className="h-3.5 w-3.5 mr-1" />Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 mt-4">
            {/* Aggregate stats */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Sub-Accounts</CardTitle></CardHeader>
                <CardContent><p className="text-2xl font-bold">{subAccounts.length}</p></CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Contacts</CardTitle></CardHeader>
                <CardContent><p className="text-2xl font-bold flex items-center gap-2"><Users className="h-5 w-5 text-primary" />{stats?.totalLeads || 0}</p></CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Calls</CardTitle></CardHeader>
                <CardContent><p className="text-2xl font-bold flex items-center gap-2"><Phone className="h-5 w-5 text-primary" />{stats?.totalCalls || 0}</p></CardContent>
              </Card>
            </div>

            {/* Sub-account cards */}
            <div>
              <h2 className="text-lg font-semibold mb-3">Sub-Accounts</h2>
              {subAccounts.length === 0 ? (
                <p className="text-sm text-muted-foreground">No sub-accounts yet. Create one to get started.</p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {subAccounts.map((sa) => (
                    <Card key={sa.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate(`/agency/accounts/${sa.id}`)}>
                      <CardContent className="pt-5 space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-semibold">{sa.name}</p>
                            <Badge variant={sa.status === "active" ? "default" : "secondary"} className="mt-1 text-[10px]">{sa.status}</Badge>
                          </div>
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); switchInto(sa.id); }}>
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="flex gap-4 text-xs text-muted-foreground">
                          <span><Users className="h-3 w-3 inline mr-1" />{perAccountStats?.leadCounts[sa.id] || 0} contacts</span>
                          <span><Phone className="h-3 w-3 inline mr-1" />{perAccountStats?.callCounts[sa.id] || 0} calls</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="analytics" className="mt-4">
            <AgencyAnalytics />
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={createSubOpen} onOpenChange={setCreateSubOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Sub-Account</DialogTitle></DialogHeader>
          <Input placeholder="Account name" value={newSubName} onChange={(e) => setNewSubName(e.target.value)} />
          <DialogFooter>
            <Button onClick={handleCreateSub}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default AgencyDashboard;
