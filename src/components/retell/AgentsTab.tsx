import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Bot, RefreshCw, Loader2, Globe, Volume2, Pencil, CheckCircle2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type RetellAgent = {
  agent_id: string;
  agent_name: string;
  voice_id?: string;
  language?: string;
  response_engine?: { type: string; llm_id?: string; version?: number };
  webhook_url?: string;
  last_modification_timestamp?: number;
  voice_temperature?: number;
  voice_speed?: number;
  ambient_sound?: string;
  is_published?: boolean;
  version?: number;
  max_call_duration_ms?: number;
  interruption_sensitivity?: number;
  channel?: string;
  end_call_after_silence_ms?: number;
};

const AMBIENT_SOUNDS = ["", "coffee-shop", "convention-hall", "summer-outdoor", "mountain-outdoor", "static-noise", "call-center"];

const AgentsTab = () => {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    agent_name: "",
    language: "en-US",
    ambient_sound: "",
    interruption_sensitivity: 0.9,
    max_call_duration_ms: 600000,
    end_call_after_silence_ms: 30000,
  });

  const { data: rawAgents, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["retell-live-agents"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("retell-list-agents", {
        body: {},
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      return (data?.agents || []) as RetellAgent[];
    },
  });

  // Deduplicate by agent_id, keeping highest version (latest)
  const agents = useMemo(() => {
    if (!rawAgents) return [];
    const map = new Map<string, RetellAgent>();
    rawAgents.forEach(a => {
      const existing = map.get(a.agent_id);
      if (!existing || (a.version || 0) > (existing.version || 0)) {
        map.set(a.agent_id, a);
      }
    });
    return Array.from(map.values());
  }, [rawAgents]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!selectedId) return;
      const { data, error } = await supabase.functions.invoke("retell-list-agents", {
        body: {
          action: "update",
          agent_id: selectedId,
          updates: {
            agent_name: editForm.agent_name,
            language: editForm.language,
            ambient_sound: editForm.ambient_sound || null,
            interruption_sensitivity: editForm.interruption_sensitivity,
            max_call_duration_ms: editForm.max_call_duration_ms,
            end_call_after_silence_ms: editForm.end_call_after_silence_ms,
          },
        },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.details));
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["retell-live-agents"] });
      toast.success("Agent updated in Retell AI");
      setEditOpen(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const openEdit = (agent: RetellAgent) => {
    setSelectedId(agent.agent_id);
    setEditForm({
      agent_name: agent.agent_name || "",
      language: agent.language || "en-US",
      ambient_sound: agent.ambient_sound || "",
      interruption_sensitivity: agent.interruption_sensitivity ?? 0.9,
      max_call_duration_ms: agent.max_call_duration_ms ?? 600000,
      end_call_after_silence_ms: agent.end_call_after_silence_ms ?? 30000,
    });
    setEditOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium">Live Retell AI Agents</h3>
          <p className="text-xs text-muted-foreground">{agents.length} unique agent{agents.length !== 1 ? "s" : ""} in your Retell account</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isRefetching}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${isRefetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : agents.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bot className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">No agents found in your Retell AI account.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {agents.map((agent) => {
            const isSelected = selectedId === agent.agent_id;
            return (
              <Card
                key={agent.agent_id}
                className={`cursor-pointer transition-all ${isSelected ? "ring-2 ring-primary" : "hover:border-primary/40"}`}
                onClick={() => setSelectedId(isSelected ? null : agent.agent_id)}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Bot className="h-4 w-4 text-primary" />
                      {agent.agent_name || "Unnamed Agent"}
                      {isSelected && <CheckCircle2 className="h-4 w-4 text-primary" />}
                    </CardTitle>
                    <div className="flex gap-1.5 items-center">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={(e) => { e.stopPropagation(); openEdit(agent); }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      {agent.is_published ? (
                        <Badge className="text-xs">Published</Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs">Draft</Badge>
                      )}
                      {agent.version && (
                        <Badge variant="outline" className="text-xs">v{agent.version}</Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground w-16 shrink-0">Agent ID</span>
                    <code className="bg-muted px-1.5 py-0.5 rounded font-mono truncate">{agent.agent_id}</code>
                  </div>
                  {agent.voice_id && (
                    <div className="flex items-center gap-2">
                      <Volume2 className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{agent.voice_id}</span>
                    </div>
                  )}
                  {agent.language && (
                    <div className="flex items-center gap-2">
                      <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                      <Badge variant="secondary" className="text-xs">{agent.language}</Badge>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {agent.response_engine && (
                      <Badge variant="outline" className="text-xs capitalize">{agent.response_engine.type}</Badge>
                    )}
                    {agent.ambient_sound && (
                      <Badge variant="secondary" className="text-xs capitalize">🔊 {agent.ambient_sound}</Badge>
                    )}
                    {agent.channel && (
                      <Badge variant="secondary" className="text-xs capitalize">{agent.channel}</Badge>
                    )}
                  </div>
                  {agent.last_modification_timestamp && (
                    <p className="text-muted-foreground">
                      Updated: {new Date(agent.last_modification_timestamp).toLocaleDateString()}
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Agent</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Agent Name</Label>
              <Input value={editForm.agent_name} onChange={e => setEditForm(f => ({ ...f, agent_name: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Language</Label>
              <Select value={editForm.language} onValueChange={v => setEditForm(f => ({ ...f, language: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["en-US", "en-IN", "en-GB", "en-AU", "es-ES", "es-419", "fr-FR", "de-DE", "pt-BR", "pt-PT", "ja-JP", "zh-CN", "ko-KR", "hi-IN", "ar-SA", "multi"].map(l => (
                    <SelectItem key={l} value={l}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Ambient Sound</Label>
              <Select value={editForm.ambient_sound} onValueChange={v => setEditForm(f => ({ ...f, ambient_sound: v }))}>
                <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                <SelectContent>
                  {AMBIENT_SOUNDS.map(s => (
                    <SelectItem key={s || "none"} value={s || "none"} className="capitalize">{s || "None"}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Interruption Sensitivity: {editForm.interruption_sensitivity.toFixed(1)}</Label>
              <Slider
                value={[editForm.interruption_sensitivity]}
                onValueChange={([v]) => setEditForm(f => ({ ...f, interruption_sensitivity: v }))}
                min={0} max={1} step={0.1}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Max Call Duration (s)</Label>
                <Input
                  type="number"
                  value={Math.round(editForm.max_call_duration_ms / 1000)}
                  onChange={e => setEditForm(f => ({ ...f, max_call_duration_ms: Number(e.target.value) * 1000 }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Silence Timeout (s)</Label>
                <Input
                  type="number"
                  value={Math.round(editForm.end_call_after_silence_ms / 1000)}
                  onChange={e => setEditForm(f => ({ ...f, end_call_after_silence_ms: Number(e.target.value) * 1000 }))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending}>
              {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save to Retell
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AgentsTab;
