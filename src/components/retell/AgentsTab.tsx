import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Bot, Plus, Pencil, Trash2, Loader2, Star } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const VOICES = ["default", "rachel", "drew", "clyde", "paul", "domi", "dave", "fin", "sarah", "antoni", "thomas", "charlie", "emily", "elli", "callum", "patrick", "harry", "liam", "dorothy", "josh", "arnold", "charlotte", "matilda", "matthew", "james", "joseph", "jessica", "ryan", "sam", "lily", "grace"];
const LANGUAGES = ["en", "es", "fr", "de", "pt", "ja", "zh", "ko", "hi", "ar"];

type Agent = {
  id: string;
  name: string;
  agent_id: string;
  description: string | null;
  is_default: boolean | null;
  voice: string | null;
  language: string | null;
};

const emptyForm = { name: "", agent_id: "", description: "", is_default: false, voice: "default", language: "en" };

const AgentsTab = () => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [form, setForm] = useState(emptyForm);

  const { data: agents, isLoading } = useQuery({
    queryKey: ["retell-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("retell_agents")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as Agent[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");
      if (editing) {
        const { error } = await supabase.from("retell_agents").update({
          name: form.name,
          agent_id: form.agent_id,
          description: form.description,
          is_default: form.is_default,
          voice: form.voice,
          language: form.language,
        }).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("retell_agents").insert({
          name: form.name,
          agent_id: form.agent_id,
          description: form.description,
          is_default: form.is_default,
          voice: form.voice,
          language: form.language,
          user_id: session.user.id,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["retell-agents"] });
      toast.success(editing ? "Agent updated" : "Agent created");
      setOpen(false);
      setEditing(null);
      setForm(emptyForm);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("retell_agents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["retell-agents"] });
      toast.success("Agent deleted");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const openEdit = (agent: Agent) => {
    setEditing(agent);
    setForm({
      name: agent.name,
      agent_id: agent.agent_id,
      description: agent.description || "",
      is_default: agent.is_default || false,
      voice: agent.voice || "default",
      language: agent.language || "en",
    });
    setOpen(true);
  };

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">AI Agent Configurations</h3>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Add Agent</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Agent" : "New Agent"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Sales Agent" />
              </div>
              <div className="space-y-2">
                <Label>Retell Agent ID</Label>
                <Input value={form.agent_id} onChange={e => setForm(f => ({ ...f, agent_id: e.target.value }))} placeholder="agent_xxxxxxxxxxxx" />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Used for outbound sales calls" rows={2} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Voice</Label>
                  <Select value={form.voice} onValueChange={v => setForm(f => ({ ...f, voice: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {VOICES.map(v => <SelectItem key={v} value={v} className="capitalize">{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Language</Label>
                  <Select value={form.language} onValueChange={v => setForm(f => ({ ...f, language: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {LANGUAGES.map(l => <SelectItem key={l} value={l} className="uppercase">{l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={form.is_default} onCheckedChange={v => setForm(f => ({ ...f, is_default: v }))} />
                <Label>Default agent</Label>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !form.name || !form.agent_id}>
                {saveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {editing ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (agents || []).length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bot className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">No agents configured yet. Add your first Retell AI agent.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(agents || []).map(agent => (
            <Card key={agent.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Bot className="h-4 w-4" />
                    {agent.name}
                    {agent.is_default && <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />}
                  </CardTitle>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(agent)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate(agent.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {agent.description && <p className="text-muted-foreground">{agent.description}</p>}
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="text-xs font-mono">{agent.agent_id}</Badge>
                  <Badge variant="secondary" className="capitalize">{agent.voice || "default"}</Badge>
                  <Badge variant="secondary" className="uppercase">{agent.language || "en"}</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default AgentsTab;
