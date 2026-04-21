import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Settings, Loader2, Copy, Check, AlertCircle, CheckCircle2, ExternalLink, Eye, EyeOff } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { invokeOrganizationManagement } from "@/lib/organizationManagement";
import { useAuth } from "@/hooks/useAuth";

interface OrgConfig {
  id: string;
  name: string;
  webhook_url: string;
  api_key_status: Record<string, boolean>;
}

const ConfigTab = () => {
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const [copied, setCopied] = useState(false);
  const [copiedInbound, setCopiedInbound] = useState(false);
  const [orgConfig, setOrgConfig] = useState<OrgConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);

  // Form state for org API keys
  const [retellApiKey, setRetellApiKey] = useState("");
  const [retellAgentId, setRetellAgentId] = useState("");
  const [retellFromNumber, setRetellFromNumber] = useState("");
  const [retellInboundAgentId, setRetellInboundAgentId] = useState("");

  useEffect(() => {
    // Only fetch when auth is ready and user is logged in
    if (!authLoading && user) {
      fetchOrgConfig();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const buildWebhookUrl = (orgId: string) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
    return `${supabaseUrl}/functions/v1/org-retell-webhook/${orgId}`;
  };

  const fetchOrgConfig = async () => {
    try {
      setLoading(true);
      const result = await invokeOrganizationManagement({ action: "get_settings" }) as any;
      if (result.organization) {
        const orgId = result.organization.id;
        // Use returned webhook_url or construct it from org ID
        const webhookUrl = result.organization.webhook_url || buildWebhookUrl(orgId);
        setOrgConfig({
          id: orgId,
          name: result.organization.name,
          webhook_url: webhookUrl,
          api_key_status: result.api_key_status || {},
        });
      }
    } catch (error) {
      console.error("Failed to fetch org config:", error);
    } finally {
      setLoading(false);
    }
  };

  const saveApiKeys = async () => {
    setSaving(true);
    try {
      const updates: Record<string, string> = {};
      if (retellApiKey.trim()) updates.retell_api_key = retellApiKey.trim();
      if (retellAgentId.trim()) updates.retell_agent_id = retellAgentId.trim();
      if (retellFromNumber.trim()) updates.retell_from_number = retellFromNumber.trim();
      if (retellInboundAgentId.trim()) updates.retell_inbound_agent_id = retellInboundAgentId.trim();

      if (Object.keys(updates).length === 0) {
        toast.error("Please enter at least one value to save");
        setSaving(false);
        return;
      }

      const result = await invokeOrganizationManagement({
        action: "update_api_keys",
        api_keys: updates,
      }) as any;

      if (result.success) {
        toast.success("Configuration saved successfully");
        setRetellApiKey("");
        setRetellAgentId("");
        setRetellFromNumber("");
        setRetellInboundAgentId("");
        fetchOrgConfig();
        queryClient.invalidateQueries({ queryKey: ["retell-live-agents"] });
      }
    } catch (error) {
      console.error("Failed to save API keys:", error);
      toast.error("Failed to save configuration");
    } finally {
      setSaving(false);
    }
  };

  const copyWebhook = () => {
    if (orgConfig?.webhook_url) {
      navigator.clipboard.writeText(orgConfig.webhook_url);
      setCopied(true);
      toast.success("Webhook URL copied");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const inboundWebhookUrl = orgConfig?.webhook_url?.replace('org-retell-webhook', 'retell-inbound-webhook') || '';
  
  const copyInboundWebhook = () => {
    if (inboundWebhookUrl) {
      navigator.clipboard.writeText(inboundWebhookUrl);
      setCopiedInbound(true);
      toast.success("Inbound webhook URL copied");
      setTimeout(() => setCopiedInbound(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      {/* API Status Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">API Configuration Status</CardTitle>
          <CardDescription>Current status of your Retell AI integration</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center gap-2">
              {orgConfig?.api_key_status?.retell_api_key ? (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              ) : (
                <AlertCircle className="h-4 w-4 text-destructive" />
              )}
              <span className="text-sm">API Key</span>
              <Badge variant={orgConfig?.api_key_status?.retell_api_key ? "default" : "destructive"} className="text-xs ml-auto">
                {orgConfig?.api_key_status?.retell_api_key ? "Configured" : "Missing"}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              {orgConfig?.api_key_status?.retell_agent_id ? (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              ) : (
                <AlertCircle className="h-4 w-4 text-muted-foreground" />
              )}
              <span className="text-sm">Agent ID</span>
              <Badge variant={orgConfig?.api_key_status?.retell_agent_id ? "default" : "secondary"} className="text-xs ml-auto">
                {orgConfig?.api_key_status?.retell_agent_id ? "Configured" : "Not Set"}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              {orgConfig?.api_key_status?.retell_from_number ? (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              ) : (
                <AlertCircle className="h-4 w-4 text-muted-foreground" />
              )}
              <span className="text-sm">From Number</span>
              <Badge variant={orgConfig?.api_key_status?.retell_from_number ? "default" : "secondary"} className="text-xs ml-auto">
                {orgConfig?.api_key_status?.retell_from_number ? "Configured" : "Not Set"}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              {orgConfig?.api_key_status?.retell_inbound_agent_id ? (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              ) : (
                <AlertCircle className="h-4 w-4 text-muted-foreground" />
              )}
              <span className="text-sm">Inbound Agent</span>
              <Badge variant={orgConfig?.api_key_status?.retell_inbound_agent_id ? "default" : "secondary"} className="text-xs ml-auto">
                {orgConfig?.api_key_status?.retell_inbound_agent_id ? "Configured" : "Not Set"}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Webhook URLs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Webhook URLs</CardTitle>
          <CardDescription>Configure these URLs in your Retell AI dashboard</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Important</AlertTitle>
            <AlertDescription>
              Copy these webhook URLs and paste them in your Retell AI agent settings to receive call events.
            </AlertDescription>
          </Alert>
          
          <div className="space-y-2">
            <Label>Post-Call Webhook (for call events)</Label>
            <div className="flex items-center gap-2">
              <Input value={orgConfig?.webhook_url || ""} readOnly className="font-mono text-xs" />
              <Button variant="outline" size="icon" onClick={copyWebhook}>
                {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* API Keys Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Settings className="h-4 w-4" /> API Configuration
          </CardTitle>
          <CardDescription>Enter your Retell AI credentials (existing values are not shown for security)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Retell API Key</Label>
            <div className="flex gap-2">
              <Input 
                type={showApiKey ? "text" : "password"}
                placeholder={orgConfig?.api_key_status?.retell_api_key ? "••••••••••••••••" : "Enter your Retell API key"}
                value={retellApiKey} 
                onChange={e => setRetellApiKey(e.target.value)} 
              />
              <Button variant="outline" size="icon" onClick={() => setShowApiKey(!showApiKey)}>
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Find this in Retell Dashboard → Settings → API Keys</p>
          </div>
          
          <div className="space-y-2">
            <Label>Default Agent ID</Label>
            <Input 
              placeholder={orgConfig?.api_key_status?.retell_agent_id ? "••••••••" : "agent_xxxxxxxxxxxx"}
              value={retellAgentId} 
              onChange={e => setRetellAgentId(e.target.value)} 
            />
            <p className="text-xs text-muted-foreground">Default agent for outbound calls</p>
          </div>
          
          <div className="space-y-2">
            <Label>From Phone Number</Label>
            <Input 
              placeholder={orgConfig?.api_key_status?.retell_from_number ? "••••••••" : "+15551234567"}
              value={retellFromNumber} 
              onChange={e => setRetellFromNumber(e.target.value)} 
            />
            <p className="text-xs text-muted-foreground">Caller ID for outbound PSTN calls (must be a Retell phone number)</p>
          </div>
          
          <div className="space-y-2">
            <Label>Inbound Agent ID (Optional)</Label>
            <Input 
              placeholder={orgConfig?.api_key_status?.retell_inbound_agent_id ? "••••••••" : "agent_xxxxxxxxxxxx"}
              value={retellInboundAgentId} 
              onChange={e => setRetellInboundAgentId(e.target.value)} 
            />
            <p className="text-xs text-muted-foreground">Agent for handling incoming calls. Uses default agent if not set.</p>
          </div>
          
          <Button onClick={saveApiKeys} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save Configuration
          </Button>
        </CardContent>
      </Card>

      {/* Setup Guide Link */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Need help setting up?</p>
              <p className="text-xs text-muted-foreground">View the complete Retell AI integration guide</p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <a href="https://docs.retellai.com" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4 mr-2" />
                Retell Docs
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ConfigTab;
