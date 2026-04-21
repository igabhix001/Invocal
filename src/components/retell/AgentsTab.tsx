import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Bot, RefreshCw, Loader2, Globe, Volume2, Pencil, CheckCircle2, FileText, AlertCircle, Settings } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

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

const AMBIENT_SOUNDS = ["none", "coffee-shop", "convention-hall", "summer-outdoor", "mountain-outdoor", "static-noise", "call-center"];

const AgentsTab = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editTab, setEditTab] = useState("settings");
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [apiKeyMissing, setApiKeyMissing] = useState(false);
  const [editForm, setEditForm] = useState({
    agent_name: "",
    language: "en-US",
    ambient_sound: "none",
    interruption_sensitivity: 0.9,
    max_call_duration_ms: 600000,
    end_call_after_silence_ms: 30000,
  });
  const [promptForm, setPromptForm] = useState({
    llm_id: "",
    general_prompt: "",
    begin_message: "",
  });

  const { data: rawAgents, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["retell-live-agents"],
    queryFn: async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session?.access_token) {
        throw new Error("Not authenticated");
      }
      const { data, error } = await supabase.functions.invoke("retell-list-agents", {
        body: {},
        headers: { Authorization: `Bearer ${session.session.access_token}` },
      });
      if (error) throw new Error(error.message);
      // Check if API key is missing
      if (data?.error === 'Retell API key not configured') {
        setApiKeyMissing(true);
        return [] as RetellAgent[];
      }
      setApiKeyMissing(false);
      if (data?.error) throw new Error(data.error);
      return (data?.agents || []) as RetellAgent[];
    },
    enabled: !authLoading && !!user,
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
            ambient_sound: editForm.ambient_sound === "none" ? null : editForm.ambient_sound,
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

  const updatePromptMutation = useMutation({
    mutationFn: async () => {
      if (!promptForm.llm_id) throw new Error("No LLM linked to this agent");
      const { data, error } = await supabase.functions.invoke("retell-list-agents", {
        body: {
          action: "update-llm",
          llm_id: promptForm.llm_id,
          llm_updates: {
            general_prompt: promptForm.general_prompt,
            begin_message: promptForm.begin_message || null,
          },
        },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.details));
      return data;
    },
    onSuccess: () => {
      toast.success("Script / prompt updated in Retell AI");
      setEditOpen(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const fetchLlmPrompt = async (llmId: string) => {
    setLoadingPrompt(true);
    try {
      const { data, error } = await supabase.functions.invoke("retell-list-agents", {
        body: { action: "get-llm", llm_id: llmId },
      });
      if (error) throw error;
      const llm = data?.llm;
      setPromptForm({
        llm_id: llmId,
        general_prompt: llm?.general_prompt || "",
        begin_message: llm?.begin_message || "",
      });
    } catch (e: any) {
      toast.error("Failed to load prompt: " + (e.message || "Unknown error"));
      setPromptForm({ llm_id: llmId, general_prompt: "", begin_message: "" });
    } finally {
      setLoadingPrompt(false);
    }
  };

  const openEdit = (agent: RetellAgent) => {
    setSelectedId(agent.agent_id);
    setEditTab("settings");
    setEditForm({
      agent_name: agent.agent_name || "",
      language: agent.language || "en-US",
      ambient_sound: agent.ambient_sound || "none",
      interruption_sensitivity: agent.interruption_sensitivity ?? 0.9,
      max_call_duration_ms: agent.max_call_duration_ms ?? 600000,
      end_call_after_silence_ms: agent.end_call_after_silence_ms ?? 30000,
    });
    // Reset prompt form
    const llmId = agent.response_engine?.llm_id || "";
    setPromptForm({ llm_id: llmId, general_prompt: "", begin_message: "" });
    setEditOpen(true);
    // Pre-fetch LLM prompt if available
    if (llmId) {
      fetchLlmPrompt(llmId);
    }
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
      ) : apiKeyMissing ? (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Retell API Key Not Configured</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>Your organization hasn't configured a Retell API key yet. To view and manage your Retell AI agents, please add your API key in the settings.</p>
            <Button size="sm" onClick={() => navigate("/settings?tab=integrations")}>
              <Settings className="h-4 w-4 mr-2" />
              Configure API Key
            </Button>
          </AlertDescription>
        </Alert>
      ) : agents.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bot className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">No agents found in your Retell AI account.</p>
            <p className="text-xs text-muted-foreground mt-1">Create agents in your Retell dashboard to see them here.</p>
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
                  {agent.response_engine?.llm_id && (
                    <div className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground">LLM linked</span>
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
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Agent</DialogTitle>
          </DialogHeader>
          <Tabs value={editTab} onValueChange={setEditTab}>
            <TabsList className="w-full">
              <TabsTrigger value="settings" className="flex-1">Settings</TabsTrigger>
              <TabsTrigger value="script" className="flex-1">Script / Prompt</TabsTrigger>
            </TabsList>

            <TabsContent value="settings" className="space-y-4 mt-4">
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
                      <SelectItem key={s} value={s} className="capitalize">{s === "none" ? "None" : s}</SelectItem>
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
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
                <Button onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending}>
                  {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Save Settings
                </Button>
              </DialogFooter>
            </TabsContent>

            <TabsContent value="script" className="space-y-4 mt-4">
              {!promptForm.llm_id ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>This agent doesn't have a Retell LLM linked.</p>
                  <p className="text-xs mt-1">Attach a Retell LLM response engine in the Retell dashboard to edit prompts here.</p>
                </div>
              ) : loadingPrompt ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label>Opening Message</Label>
                    <Input
                      value={promptForm.begin_message}
                      onChange={e => setPromptForm(f => ({ ...f, begin_message: e.target.value }))}
                      placeholder="Hey, this is Sarah from..."
                    />
                    <p className="text-xs text-muted-foreground">First message the agent says when the call starts.</p>
                  </div>
                  <div className="space-y-2">
                    <Label>System Prompt / Script</Label>
                    <Textarea
                      value={promptForm.general_prompt}
                      onChange={e => setPromptForm(f => ({ ...f, general_prompt: e.target.value }))}
                      placeholder="You are a friendly sales agent..."
                      rows={12}
                      className="font-mono text-sm"
                    />
                    <p className="text-xs text-muted-foreground">
                      This is the main system prompt that controls the agent's behavior, personality, and script.
                    </p>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
                    <Button onClick={() => updatePromptMutation.mutate()} disabled={updatePromptMutation.isPending}>
                      {updatePromptMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Save Script
                    </Button>
                  </DialogFooter>
                </>
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AgentsTab;
