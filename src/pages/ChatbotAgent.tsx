import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageSquare, Copy, Check, ExternalLink, Globe, Send, Code } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const ChatbotAgent = () => {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState<string | null>(null);
  const [editAgentId, setEditAgentId] = useState("");
  const [editLlmId, setEditLlmId] = useState("");
  const [initialized, setInitialized] = useState(false);

  const { data: agentId, isLoading } = useQuery({
    queryKey: ["chatbot-agent-id"],
    queryFn: async () => {
      const { data } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "chatbot_agent_id")
        .maybeSingle();
      return data?.value || "";
    },
  });

  const { data: llmId } = useQuery({
    queryKey: ["chatbot-llm-id"],
    queryFn: async () => {
      const { data } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "chatbot_llm_id")
        .maybeSingle();
      return data?.value || "";
    },
  });

  if (!initialized && !isLoading) {
    setEditAgentId(agentId || "");
    setEditLlmId(llmId || "");
    setInitialized(true);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      
      await supabase.from("app_settings").upsert(
        { key: "chatbot_agent_id", value: editAgentId, updated_by: userId },
        { onConflict: "key" }
      );
      
      if (editLlmId) {
        await supabase.from("app_settings").upsert(
          { key: "chatbot_llm_id", value: editLlmId, updated_by: userId },
          { onConflict: "key" }
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chatbot-agent-id"] });
      queryClient.invalidateQueries({ queryKey: ["chatbot-llm-id"] });
      toast.success("Chatbot agent configuration saved");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const embedCode = `<!-- Retell AI Chatbot Widget -->
<script>
  (function() {
    var script = document.createElement('script');
    script.src = 'https://cdn.retellai.com/web-agent/v1.0.0/retell-web-agent.min.js';
    script.async = true;
    document.head.appendChild(script);
    
    script.onload = function() {
      RetellWebAgent.init({
        agentId: '${editAgentId || 'YOUR_CHATBOT_AGENT_ID'}',
        position: 'bottom-right',
        primaryColor: '#3B82F6',
        greeting: 'Hi! How can I help you today?',
        onMessage: function(message) {
          // Optional: Send message to your backend for logging
          console.log('Chat message:', message);
        }
      });
    };
  })();
</script>`;

  const reactCode = `import { useEffect } from 'react';

function ChatbotWidget() {
  useEffect(() => {
    // Load Retell AI SDK
    const script = document.createElement('script');
    script.src = 'https://cdn.retellai.com/web-agent/v1.0.0/retell-web-agent.min.js';
    script.async = true;
    document.head.appendChild(script);
    
    script.onload = () => {
      window.RetellWebAgent.init({
        agentId: '${editAgentId || 'YOUR_CHATBOT_AGENT_ID'}',
        position: 'bottom-right',
        primaryColor: '#3B82F6',
        greeting: 'Hi! How can I help you today?',
      });
    };
    
    return () => {
      // Cleanup on unmount
      if (window.RetellWebAgent) {
        window.RetellWebAgent.destroy();
      }
    };
  }, []);
  
  return null;
}

export default ChatbotWidget;`;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3">
          <MessageSquare className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-3xl font-bold">AI Chatbot Agent</h1>
            <p className="text-muted-foreground">Configure and integrate your Retell AI chatbot</p>
          </div>
        </div>

        <Tabs defaultValue="config" className="space-y-6">
          <TabsList>
            <TabsTrigger value="config">Configuration</TabsTrigger>
            <TabsTrigger value="integration">Integration Options</TabsTrigger>
            <TabsTrigger value="embed">Embed Code</TabsTrigger>
            <TabsTrigger value="advanced">Advanced</TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  Chatbot Agent Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Chatbot Agent ID</Label>
                  <Input
                    placeholder="agent_xxxxxxxxxxxx"
                    value={editAgentId}
                    onChange={(e) => setEditAgentId(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Your Retell AI chatbot agent ID from the Retell dashboard
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>LLM ID (Optional)</Label>
                  <Input
                    placeholder="llm_xxxxxxxxxxxx"
                    value={editLlmId}
                    onChange={(e) => setEditLlmId(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Custom LLM configuration ID if using a specific model
                  </p>
                </div>

                <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? "Saving..." : "Save Configuration"}
                </Button>

                <div className="pt-4 border-t">
                  <h3 className="font-medium mb-2">Status</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span>Chatbot Agent ID</span>
                      <Badge variant={agentId ? "default" : "destructive"}>
                        {agentId ? "Configured" : "Not Set"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>LLM Configuration</span>
                      <Badge variant={llmId ? "default" : "secondary"}>
                        {llmId ? "Custom" : "Default"}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="integration" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Integration Options</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-start gap-4 p-4 border rounded-lg">
                    <Globe className="h-6 w-6 text-primary mt-1" />
                    <div className="flex-1">
                      <h3 className="font-semibold">Website Widget</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        Add a chat widget to any website with a simple script tag
                      </p>
                      <Badge variant="outline">Recommended</Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 border rounded-lg">
                    <MessageSquare className="h-6 w-6 text-primary mt-1" />
                    <div className="flex-1">
                      <h3 className="font-semibold">WhatsApp Integration</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        Connect via Twilio to handle WhatsApp messages
                      </p>
                      <Badge variant="secondary">Coming Soon</Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 border rounded-lg">
                    <Send className="h-6 w-6 text-primary mt-1" />
                    <div className="flex-1">
                      <h3 className="font-semibold">SMS Chatbot</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        AI responses via SMS using your Twilio number
                      </p>
                      <Badge variant="secondary">Coming Soon</Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 border rounded-lg">
                    <Code className="h-6 w-6 text-primary mt-1" />
                    <div className="flex-1">
                      <h3 className="font-semibold">Custom API Integration</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        Build custom integrations using Retell AI's API
                      </p>
                      <Button variant="outline" size="sm" asChild>
                        <a href="https://docs.retellai.com" target="_blank" rel="noopener noreferrer">
                          View Documentation <ExternalLink className="h-3 w-3 ml-1" />
                        </a>
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="embed" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Website Embed Code</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>HTML Embed Code</Label>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(embedCode, "html")}
                    >
                      {copied === "html" ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      {copied === "html" ? "Copied!" : "Copy"}
                    </Button>
                  </div>
                  <Textarea
                    value={embedCode}
                    readOnly
                    rows={15}
                    className="font-mono text-xs"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Add this code before the closing &lt;/body&gt; tag of your website
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>React Component Code</Label>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(reactCode, "react")}
                    >
                      {copied === "react" ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      {copied === "react" ? "Copied!" : "Copy"}
                    </Button>
                  </div>
                  <Textarea
                    value={reactCode}
                    readOnly
                    rows={18}
                    className="font-mono text-xs"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Use this component in your React/Next.js application
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="advanced" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Advanced Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-muted rounded-lg space-y-2">
                  <h3 className="font-semibold">Database Integration</h3>
                  <p className="text-sm text-muted-foreground">
                    The chatbot agent can be configured with custom functions to:
                  </p>
                  <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1 ml-2">
                    <li>Find existing leads by phone or email</li>
                    <li>Create new leads from chat conversations</li>
                    <li>Update lead information in real-time</li>
                    <li>Book appointments directly from chat</li>
                    <li>Schedule follow-ups</li>
                  </ul>
                </div>

                <div className="p-4 bg-muted rounded-lg space-y-2">
                  <h3 className="font-semibold">Webhook Configuration</h3>
                  <p className="text-sm text-muted-foreground mb-2">
                    Set these webhooks in your Retell AI dashboard:
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <code className="text-xs bg-background px-2 py-1 rounded flex-1">
                        {`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/retell-webhook`}
                      </code>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          copyToClipboard(
                            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/retell-webhook`,
                            "webhook"
                          )
                        }
                      >
                        {copied === "webhook" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="p-4 border-l-4 border-blue-500 bg-blue-50 dark:bg-blue-950">
                  <p className="text-sm">
                    <strong>Note:</strong> Chat history and lead tracking features will be added in a future update.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default ChatbotAgent;
