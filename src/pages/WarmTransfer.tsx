import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, Phone, PhoneForwarded, Star } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const WarmTransfer = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [phone, setPhone] = useState("");
  const [agentId, setAgentId] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const { data: agents } = useQuery({
    queryKey: ["retell-agents-transfer"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("retell_agents")
        .select("*")
        .order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: numbers, isLoading } = useQuery({
    queryKey: ["warm-transfer-numbers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("warm_transfer_numbers")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not authenticated");

      // If setting as default, unset other defaults for this agent
      if (isDefault) {
        await supabase
          .from("warm_transfer_numbers")
          .update({ is_default: false })
          .eq("agent_id", agentId)
          .eq("user_id", user.id);
      }

      const { error } = await supabase.from("warm_transfer_numbers").insert({
        user_id: user.id,
        agent_id: agentId,
        label,
        phone_number: phone,
        is_default: isDefault,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warm-transfer-numbers"] });
      toast.success("Transfer number added");
      resetForm();
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("warm_transfer_numbers")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warm-transfer-numbers"] });
      toast.success("Transfer number removed");
    },
    onError: (e) => toast.error(e.message),
  });

  const toggleDefault = useMutation({
    mutationFn: async ({
      id,
      agentId: aId,
      current,
    }: {
      id: string;
      agentId: string;
      current: boolean;
    }) => {
      if (!user) throw new Error("Not authenticated");
      if (!current) {
        // Unset others for same agent
        await supabase
          .from("warm_transfer_numbers")
          .update({ is_default: false })
          .eq("agent_id", aId)
          .eq("user_id", user.id);
      }
      const { error } = await supabase
        .from("warm_transfer_numbers")
        .update({ is_default: !current })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warm-transfer-numbers"] });
    },
  });

  const resetForm = () => {
    setLabel("");
    setPhone("");
    setAgentId("");
    setIsDefault(false);
    setOpen(false);
  };

  const getAgentName = (aId: string) =>
    agents?.find((a) => a.agent_id === aId)?.name || aId;

  const groupedByAgent = (numbers || []).reduce(
    (acc, n) => {
      if (!acc[n.agent_id]) acc[n.agent_id] = [];
      acc[n.agent_id].push(n);
      return acc;
    },
    {} as Record<string, typeof numbers>,
  );

  const totalNumbers = numbers?.length || 0;
  const totalAgents = Object.keys(groupedByAgent).length;
  const defaultCount =
    numbers?.filter((n) => n.is_default).length || 0;

  return (
    <DashboardLayout
      title="Warm Transfer"
      subtitle="Configure default transfer phone numbers per agent"
      actions={
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1" />
              Add Number
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Transfer Number</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label>Agent</Label>
                <Select value={agentId} onValueChange={setAgentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an agent" />
                  </SelectTrigger>
                  <SelectContent>
                    {(agents || []).map((a) => (
                      <SelectItem key={a.agent_id} value={a.agent_id}>
                        {a.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="__global__">
                      All Agents (Global)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Label</Label>
                <Input
                  placeholder="e.g. Sales Manager, Support Lead"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Phone Number</Label>
                <Input
                  placeholder="+1234567890"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={isDefault}
                  onCheckedChange={setIsDefault}
                />
                <Label>Set as default for this agent</Label>
              </div>
              <Button
                className="w-full"
                disabled={!label || !phone || !agentId}
                onClick={() => addMutation.mutate()}
              >
                Add Transfer Number
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      }
    >
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Phone className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Transfer Numbers
                  </p>
                  <p className="text-2xl font-bold font-display">
                    {totalNumbers}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <PhoneForwarded className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Agents Configured
                  </p>
                  <p className="text-2xl font-bold font-display">
                    {totalAgents}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Star className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Default Numbers
                  </p>
                  <p className="text-2xl font-bold font-display">
                    {defaultCount}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Numbers table grouped by agent */}
        {isLoading ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Loading transfer numbers...
            </CardContent>
          </Card>
        ) : totalNumbers === 0 ? (
          <Card>
            <CardContent className="p-8 text-center space-y-2">
              <PhoneForwarded className="h-10 w-10 mx-auto text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                No warm transfer numbers configured yet
              </p>
              <p className="text-xs text-muted-foreground">
                Add transfer numbers to enable warm transfers during live calls
              </p>
            </CardContent>
          </Card>
        ) : (
          Object.entries(groupedByAgent).map(([aId, nums]) => (
            <Card key={aId}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <PhoneForwarded className="h-4 w-4 text-primary" />
                  {aId === "__global__"
                    ? "All Agents (Global)"
                    : getAgentName(aId)}
                  <Badge variant="secondary" className="text-xs ml-auto">
                    {nums!.length} number{nums!.length !== 1 ? "s" : ""}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Label</TableHead>
                      <TableHead>Phone Number</TableHead>
                      <TableHead>Default</TableHead>
                      <TableHead className="w-[60px]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {nums!.map((n) => (
                      <TableRow key={n.id}>
                        <TableCell className="font-medium">
                          {n.label}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {n.phone_number}
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={n.is_default ?? false}
                            onCheckedChange={() =>
                              toggleDefault.mutate({
                                id: n.id,
                                agentId: n.agent_id,
                                current: n.is_default ?? false,
                              })
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => deleteMutation.mutate(n.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </DashboardLayout>
  );
};

export default WarmTransfer;
