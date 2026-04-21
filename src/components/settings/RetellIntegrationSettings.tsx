import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Phone, Copy, Check, ExternalLink, AlertCircle, CheckCircle2, Loader2, Eye, EyeOff, Info } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { invokeOrganizationManagement } from "@/lib/organizationManagement";

interface OrgSettings {
  id: string;
  name: string;
  webhook_url: string;
  api_key_status: {
    retell_api_key: boolean;
    retell_agent_id: boolean;
  };
}

interface OrgManagementResult {
  organization?: {
    id: string;
    name: string;
    webhook_url: string;
  };
  api_key_status?: Record<string, boolean>;
  success?: boolean;
}

export function RetellIntegrationSettings() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [orgSettings, setOrgSettings] = useState<OrgSettings | null>(null);
  const [copied, setCopied] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [retellApiKey, setRetellApiKey] = useState("");
  const [retellAgentId, setRetellAgentId] = useState("");
  const [testingWebhook, setTestingWebhook] = useState(false);

  useEffect(() => {
    if (user) {
      fetchOrgSettings();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const buildWebhookUrl = (orgId: string) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
    return `${supabaseUrl}/functions/v1/org-retell-webhook/${orgId}`;
  };

  const fetchOrgSettings = async () => {
    try {
      setLoading(true);
      const result = await invokeOrganizationManagement({ action: "get_settings" }) as OrgManagementResult;
      if (result.organization) {
        const orgId = result.organization.id;
        // Use returned webhook_url or construct it from org ID
        const webhookUrl = result.organization.webhook_url || buildWebhookUrl(orgId);
        setOrgSettings({
          id: orgId,
          name: result.organization.name,
          webhook_url: webhookUrl,
          api_key_status: (result.api_key_status || {}) as { retell_api_key: boolean; retell_agent_id: boolean },
        });
      }
    } catch (error) {
      console.error("Failed to fetch org settings:", error);
      toast.error("Failed to load integration settings");
    } finally {
      setLoading(false);
    }
  };

  const copyWebhookUrl = () => {
    if (orgSettings?.webhook_url) {
      navigator.clipboard.writeText(orgSettings.webhook_url);
      setCopied(true);
      toast.success("Webhook URL copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const saveApiKeys = async () => {
    if (!orgSettings) return;
    
    setSaving(true);
    try {
      const updates: Record<string, string> = {};
      if (retellApiKey.trim()) updates.retell_api_key = retellApiKey.trim();
      if (retellAgentId.trim()) updates.retell_agent_id = retellAgentId.trim();

      if (Object.keys(updates).length === 0) {
        toast.error("Please enter at least one value to save");
        setSaving(false);
        return;
      }

      const result = await invokeOrganizationManagement({
        action: "update_api_keys",
        api_keys: updates,
      }) as OrgManagementResult;

      if (result.success) {
        toast.success("API keys saved successfully");
        setRetellApiKey("");
        setRetellAgentId("");
        fetchOrgSettings();
      }
    } catch (error) {
      console.error("Failed to save API keys:", error);
      toast.error("Failed to save API keys");
    } finally {
      setSaving(false);
    }
  };

  const testWebhook = async () => {
    if (!orgSettings?.webhook_url) return;
    
    setTestingWebhook(true);
    try {
      const response = await fetch(orgSettings.webhook_url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "test",
          call: {
            call_id: "test-" + Date.now(),
            from_number: "+1234567890",
            to_number: "+0987654321",
          },
        }),
      });

      if (response.ok) {
        toast.success("Webhook test successful!");
      } else {
        const data = await response.json();
        toast.error(`Webhook test failed: ${data.error || response.statusText}`);
      }
    } catch (error) {
      toast.error("Webhook test failed - check console for details");
      console.error("Webhook test error:", error);
    } finally {
      setTestingWebhook(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm text-muted-foreground">Loading Retell integration settings...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!orgSettings) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Phone className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Retell AI Integration</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Organization Required</AlertTitle>
            <AlertDescription>
              You must be a member of an organization to configure Retell integration.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Phone className="h-5 w-5 text-primary" />
          <div>
            <CardTitle className="text-base">Retell AI Integration</CardTitle>
            <CardDescription>Configure your Retell AI voice agent for {orgSettings.name}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Status Overview */}
        <div className="flex flex-wrap gap-2">
          <Badge variant={orgSettings.api_key_status.retell_api_key ? "default" : "secondary"}>
            {orgSettings.api_key_status.retell_api_key ? (
              <><CheckCircle2 className="h-3 w-3 mr-1" /> API Key Configured</>
            ) : (
              <><AlertCircle className="h-3 w-3 mr-1" /> API Key Missing</>
            )}
          </Badge>
          <Badge variant={orgSettings.api_key_status.retell_agent_id ? "default" : "secondary"}>
            {orgSettings.api_key_status.retell_agent_id ? (
              <><CheckCircle2 className="h-3 w-3 mr-1" /> Agent ID Configured</>
            ) : (
              <><AlertCircle className="h-3 w-3 mr-1" /> Agent ID Missing</>
            )}
          </Badge>
        </div>

        <Tabs defaultValue="webhook" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="webhook">Webhook URL</TabsTrigger>
            <TabsTrigger value="credentials">API Credentials</TabsTrigger>
            <TabsTrigger value="setup">Setup Guide</TabsTrigger>
          </TabsList>

          {/* Webhook URL Tab */}
          <TabsContent value="webhook" className="space-y-4">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertTitle>Your Organization's Webhook URL</AlertTitle>
              <AlertDescription>
                Use this unique URL in your Retell AI agent configuration to receive call events.
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label>Webhook Endpoint</Label>
              <div className="flex gap-2">
                <Input
                  value={orgSettings.webhook_url}
                  readOnly
                  className="font-mono text-xs"
                />
                <Button variant="outline" size="icon" onClick={copyWebhookUrl}>
                  {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                This URL is unique to your organization and handles all Retell call events.
              </p>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={testWebhook} disabled={testingWebhook}>
                {testingWebhook ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Testing...</>
                ) : (
                  "Test Webhook"
                )}
              </Button>
            </div>
          </TabsContent>

          {/* API Credentials Tab */}
          <TabsContent value="credentials" className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Secure Storage</AlertTitle>
              <AlertDescription>
                API keys are encrypted and stored securely. For security, existing keys are not displayed.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Retell API Key</Label>
                <div className="flex gap-2">
                  <Input
                    type={showApiKey ? "text" : "password"}
                    value={retellApiKey}
                    onChange={(e) => setRetellApiKey(e.target.value)}
                    placeholder={orgSettings.api_key_status.retell_api_key ? "••••••••••••••••" : "Enter your Retell API key"}
                  />
                  <Button variant="outline" size="icon" onClick={() => setShowApiKey(!showApiKey)}>
                    {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Find this in your Retell dashboard under Settings → API Keys
                </p>
              </div>

              <div className="space-y-2">
                <Label>Default Agent ID</Label>
                <Input
                  value={retellAgentId}
                  onChange={(e) => setRetellAgentId(e.target.value)}
                  placeholder={orgSettings.api_key_status.retell_agent_id ? "••••••••" : "Enter your Retell Agent ID"}
                />
                <p className="text-xs text-muted-foreground">
                  The agent ID to use for outbound calls (found in Agent Settings)
                </p>
              </div>

              <Button onClick={saveApiKeys} disabled={saving || (!retellApiKey && !retellAgentId)}>
                {saving ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</>
                ) : (
                  "Save Credentials"
                )}
              </Button>
            </div>
          </TabsContent>

          {/* Setup Guide Tab */}
          <TabsContent value="setup" className="space-y-4">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertTitle>Complete Setup Guide</AlertTitle>
              <AlertDescription>
                Follow these steps to fully integrate Retell AI with your organization.
              </AlertDescription>
            </Alert>

            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="step1">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 1</Badge>
                    Create a Retell Account
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm">
                  <p>If you don't have a Retell account yet:</p>
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Go to <a href="https://www.retellai.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">retellai.com</a></li>
                    <li>Sign up for an account</li>
                    <li>Complete the onboarding process</li>
                  </ol>
                  <Button variant="outline" size="sm" asChild>
                    <a href="https://www.retellai.com" target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Open Retell Dashboard
                    </a>
                  </Button>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step2">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 2</Badge>
                    Get Your API Key
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm">
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>In Retell dashboard, go to <strong>Settings → API Keys</strong></li>
                    <li>Click "Create API Key" or copy an existing one</li>
                    <li>Paste it in the "API Credentials" tab above</li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step3">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 3</Badge>
                    Create or Select an Agent
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm">
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>In Retell dashboard, go to <strong>Agents</strong></li>
                    <li>Create a new agent or select an existing one</li>
                    <li>Copy the Agent ID from the agent settings</li>
                    <li>Paste it in the "API Credentials" tab above</li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step4">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 4</Badge>
                    Configure Webhook URL
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm">
                  <p><strong>This is the most important step!</strong></p>
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>In Retell dashboard, go to your <strong>Agent Settings</strong></li>
                    <li>Find the <strong>Webhook URL</strong> or <strong>Post-Call Webhook</strong> field</li>
                    <li>Paste your organization's webhook URL:</li>
                  </ol>
                  <div className="bg-muted p-2 rounded-md font-mono text-xs break-all mt-2">
                    {orgSettings.webhook_url}
                  </div>
                  <Button variant="outline" size="sm" className="mt-2" onClick={copyWebhookUrl}>
                    <Copy className="h-4 w-4 mr-2" />
                    Copy Webhook URL
                  </Button>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step5">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 5</Badge>
                    Configure Agent Functions (Optional)
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm">
                  <p>For advanced features like booking appointments or updating lead status during calls:</p>
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>In your agent's <strong>Functions</strong> tab, add custom functions</li>
                    <li>Recommended functions to add:</li>
                  </ol>
                  <ul className="list-disc list-inside ml-4 space-y-1 mt-2">
                    <li><code className="bg-muted px-1 rounded">book_appointment</code> - Schedule appointments</li>
                    <li><code className="bg-muted px-1 rounded">update_lead_status</code> - Update lead status</li>
                    <li><code className="bg-muted px-1 rounded">transfer_call</code> - Transfer to human agent</li>
                    <li><code className="bg-muted px-1 rounded">send_sms</code> - Send follow-up SMS</li>
                  </ul>
                  <p className="mt-2 text-muted-foreground">
                    These functions will be handled automatically by our webhook.
                  </p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step6">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 6</Badge>
                    Enable Call Analysis (Recommended)
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm">
                  <p>Enable post-call analysis for better insights:</p>
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>In agent settings, enable <strong>Post-Call Analysis</strong></li>
                    <li>Configure analysis to extract:</li>
                  </ol>
                  <ul className="list-disc list-inside ml-4 space-y-1 mt-2">
                    <li><code className="bg-muted px-1 rounded">user_sentiment</code> - Customer sentiment</li>
                    <li><code className="bg-muted px-1 rounded">call_successful</code> - Whether call achieved its goal</li>
                    <li><code className="bg-muted px-1 rounded">follow_up_needed</code> - If follow-up is required</li>
                    <li><code className="bg-muted px-1 rounded">intent</code> - Detected customer intent</li>
                  </ul>
                  <p className="mt-2 text-muted-foreground">
                    These values will be automatically saved to your call records.
                  </p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step7">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 7</Badge>
                    Test Your Integration
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm">
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Click the "Test Webhook" button in the Webhook URL tab</li>
                    <li>Make a test call from the Retell dashboard</li>
                    <li>Verify the call appears in your Call History</li>
                    <li>Check that transcripts and recordings are saved</li>
                  </ol>
                  <Alert className="mt-2">
                    <CheckCircle2 className="h-4 w-4" />
                    <AlertDescription>
                      Once you see calls appearing in your dashboard, your integration is complete!
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
