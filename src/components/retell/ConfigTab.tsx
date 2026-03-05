import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Settings, Loader2, Copy, Check } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const ConfigTab = () => {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);

  const { data: agentId, isLoading } = useQuery({
    queryKey: ["retell-agent-id"],
    queryFn: async () => {
      const { data } = await supabase.from("app_settings").select("value").eq("key", "retell_agent_id").maybeSingle();
      return data?.value || "";
    },
  });

  const { data: fromNumber } = useQuery({
    queryKey: ["retell-from-number"],
    queryFn: async () => {
      const { data } = await supabase.from("app_settings").select("value").eq("key", "retell_from_number").maybeSingle();
      return data?.value || "";
    },
  });

  const { data: inboundAgentId } = useQuery({
    queryKey: ["retell-inbound-agent-id"],
    queryFn: async () => {
      const { data } = await supabase.from("app_settings").select("value").eq("key", "retell_inbound_agent_id").maybeSingle();
      return data?.value || "";
    },
  });

  const { data: elevenlabsAgentId } = useQuery({
    queryKey: ["elevenlabs-agent-id"],
    queryFn: async () => {
      const { data } = await supabase.from("app_settings").select("value").eq("key", "elevenlabs_agent_id").maybeSingle();
      return data?.value || "";
    },
  });

  const { data: twilioFromNumber } = useQuery({
    queryKey: ["twilio-from-number"],
    queryFn: async () => {
      const { data } = await supabase.from("app_settings").select("value").eq("key", "twilio_from_number").maybeSingle();
      return data?.value || "";
    },
  });

  const [editAgentId, setEditAgentId] = useState("");
  const [editFromNumber, setEditFromNumber] = useState("");
  const [editInboundAgentId, setEditInboundAgentId] = useState("");
  const [editElevenlabsAgentId, setEditElevenlabsAgentId] = useState("");
  const [editTwilioFromNumber, setEditTwilioFromNumber] = useState("");
  const [initialized, setInitialized] = useState(false);

  if (!initialized && !isLoading) {
    setEditAgentId(agentId || "");
    setEditFromNumber(fromNumber || "");
    setEditInboundAgentId(inboundAgentId || "");
    setEditElevenlabsAgentId(elevenlabsAgentId || "");
    setEditTwilioFromNumber(twilioFromNumber || "");
    setInitialized(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      await supabase.from("app_settings").upsert(
        { key: "retell_agent_id", value: editAgentId, updated_by: userId },
        { onConflict: "key" }
      );
      if (editFromNumber) {
        await supabase.from("app_settings").upsert(
          { key: "retell_from_number", value: editFromNumber, updated_by: userId },
          { onConflict: "key" }
        );
      }
      if (editInboundAgentId) {
        await supabase.from("app_settings").upsert(
          { key: "retell_inbound_agent_id", value: editInboundAgentId, updated_by: userId },
          { onConflict: "key" }
        );
      }
      if (editElevenlabsAgentId) {
        await supabase.from("app_settings").upsert(
          { key: "elevenlabs_agent_id", value: editElevenlabsAgentId, updated_by: userId },
          { onConflict: "key" }
        );
      }
      if (editTwilioFromNumber) {
        await supabase.from("app_settings").upsert(
          { key: "twilio_from_number", value: editTwilioFromNumber, updated_by: userId },
          { onConflict: "key" }
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["retell-agent-id"] });
      queryClient.invalidateQueries({ queryKey: ["retell-from-number"] });
      queryClient.invalidateQueries({ queryKey: ["retell-inbound-agent-id"] });
      queryClient.invalidateQueries({ queryKey: ["elevenlabs-agent-id"] });
      queryClient.invalidateQueries({ queryKey: ["twilio-from-number"] });
      toast.success("Configuration saved");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const webhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/retell-call`;
  const twilioWebhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/twilio-webhook`;
  const twilioInboundUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/twilio-inbound`;

  const copyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Settings className="h-4 w-4" /> General Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Default Agent ID</Label>
            <Input placeholder="agent_xxxxxxxxxxxx" value={editAgentId} onChange={e => setEditAgentId(e.target.value)} />
            <p className="text-xs text-muted-foreground">Fallback agent when no specific agent is selected</p>
          </div>
          <div className="space-y-2">
            <Label>From Phone Number</Label>
            <Input placeholder="+15551234567" value={editFromNumber} onChange={e => setEditFromNumber(e.target.value)} />
            <p className="text-xs text-muted-foreground">Caller ID for outbound PSTN calls</p>
          </div>
          <div className="space-y-2">
            <Label>Inbound Agent ID</Label>
            <Input placeholder="agent_xxxxxxxxxxxx" value={editInboundAgentId} onChange={e => setEditInboundAgentId(e.target.value)} />
            <p className="text-xs text-muted-foreground">AI agent that handles incoming calls. If not set, the default agent is used.</p>
          </div>
          <div className="space-y-2">
            <Label>ElevenLabs Agent ID</Label>
            <Input placeholder="your-elevenlabs-agent-id" value={editElevenlabsAgentId} onChange={e => setEditElevenlabsAgentId(e.target.value)} />
            <p className="text-xs text-muted-foreground">Agent ID from ElevenLabs Conversational AI. Used for browser-based voice calls without Retell.</p>
          </div>
          <div className="space-y-2">
            <Label>Twilio From Number</Label>
            <Input placeholder="+15551234567" value={editTwilioFromNumber} onChange={e => setEditTwilioFromNumber(e.target.value)} />
            <p className="text-xs text-muted-foreground">Your Twilio phone number for outbound PSTN calls (replaces Retell for phone dialing).</p>
          </div>
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save Configuration
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Webhook URLs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">Retell post-call webhook:</p>
          <div className="flex items-center gap-2">
            <Input value={webhookUrl} readOnly className="font-mono text-xs" />
            <Button variant="outline" size="icon" onClick={copyWebhook}>
              {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-3">Twilio status callback (auto-configured):</p>
          <Input value={twilioWebhookUrl} readOnly className="font-mono text-xs" />
          <p className="text-xs text-muted-foreground mt-3">Twilio inbound webhook (paste into Twilio → Phone Numbers → "A Call Comes In"):</p>
          <Input value={twilioInboundUrl} readOnly className="font-mono text-xs" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">API Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span>RETELL_API_KEY</span>
              <Badge variant="outline" className="text-xs">Configured via Secrets</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>Default Agent ID</span>
              <Badge variant={agentId ? "default" : "destructive"} className="text-xs">
                {agentId ? "Set" : "Not Set"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>From Number</span>
              <Badge variant={fromNumber ? "default" : "secondary"} className="text-xs">
                {fromNumber ? "Set" : "Using Default"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>Inbound Agent ID</span>
              <Badge variant={inboundAgentId ? "default" : "secondary"} className="text-xs">
                {inboundAgentId ? "Set" : "Using Default"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>ELEVENLABS_API_KEY</span>
              <Badge variant="outline" className="text-xs">Configured via Connector</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>ElevenLabs Agent ID</span>
              <Badge variant={elevenlabsAgentId ? "default" : "destructive"} className="text-xs">
                {elevenlabsAgentId ? "Set" : "Not Set"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>TWILIO Credentials</span>
              <Badge variant="outline" className="text-xs">Configured via Secrets</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>Twilio From Number</span>
              <Badge variant={twilioFromNumber ? "default" : "destructive"} className="text-xs">
                {twilioFromNumber ? "Set" : "Not Set"}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ConfigTab;
