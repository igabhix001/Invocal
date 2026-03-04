import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSubAccount } from "@/hooks/useSubAccount";
import { useNavigate } from "react-router-dom";
import { Plus, Search, ArrowRight } from "lucide-react";
import { toast } from "sonner";

const SubAccountsList = () => {
  const { subAccounts, isAgencyOwner, createSubAccount, setActiveSubAccountId } = useSubAccount();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");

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
      toast.error("Failed to create");
    }
  };

  const switchInto = (id: string) => {
    setActiveSubAccountId(id);
    navigate("/dashboard");
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Sub-Accounts</h1>
          {isAgencyOwner && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> New Account
            </Button>
          )}
        </div>

        <div className="relative max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8 h-9" placeholder="Search accounts…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-24"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((sa) => (
                  <TableRow key={sa.id} className="cursor-pointer" onClick={() => navigate(`/agency/accounts/${sa.id}`)}>
                    <TableCell className="font-medium">{sa.name}</TableCell>
                    <TableCell><Badge variant={sa.status === "active" ? "default" : "secondary"} className="text-[10px]">{sa.status}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(sa.created_at).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); switchInto(sa.id); }}>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Sub-Account</DialogTitle></DialogHeader>
          <Input placeholder="Account name" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <DialogFooter><Button onClick={handleCreate}>Create</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default SubAccountsList;
