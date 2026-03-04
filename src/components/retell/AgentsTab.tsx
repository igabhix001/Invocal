import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bot, RefreshCw, Loader2, Phone, Globe, Volume2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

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
};

const AgentsTab = () => {
  const { data: agents, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["retell-live-agents"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("retell-list-agents");
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      return (data?.agents || []) as RetellAgent[];
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium">Live Retell AI Agents</h3>
          <p className="text-xs text-muted-foreground">Agents configured in your Retell AI account</p>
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
      ) : (agents || []).length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bot className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">No agents found in your Retell AI account.</p>
            <p className="text-xs text-muted-foreground mt-1">Create agents at retellai.com and they'll appear here.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(agents || []).map((agent, idx) => (
            <Card key={`${agent.agent_id}-${idx}`}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Bot className="h-4 w-4 text-primary" />
                    {agent.agent_name || "Unnamed Agent"}
                  </CardTitle>
                  <div className="flex gap-1.5">
                    {agent.is_published && (
                      <Badge className="text-xs">Published</Badge>
                    )}
                    {!agent.is_published && (
                      <Badge variant="secondary" className="text-xs">Draft</Badge>
                    )}
                    {agent.version && (
                      <Badge variant="outline" className="text-xs">v{agent.version}</Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {/* Agent ID */}
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground w-16 shrink-0">Agent ID</span>
                  <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono truncate">{agent.agent_id}</code>
                </div>

                {/* Voice */}
                {agent.voice_id && (
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">Voice:</span>
                    <span>{agent.voice_id}</span>
                  </div>
                )}

                {/* Language */}
                {agent.language && (
                  <div className="flex items-center gap-2">
                    <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">Language:</span>
                    <Badge variant="secondary" className="text-xs">{agent.language}</Badge>
                  </div>
                )}

                {/* Response engine */}
                {agent.response_engine && (
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">Engine:</span>
                    <Badge variant="outline" className="text-xs capitalize">{agent.response_engine.type}</Badge>
                  </div>
                )}

                {/* Settings badges */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {agent.ambient_sound && (
                    <Badge variant="secondary" className="text-xs capitalize">🔊 {agent.ambient_sound}</Badge>
                  )}
                  {agent.interruption_sensitivity != null && (
                    <Badge variant="secondary" className="text-xs">Interrupt: {agent.interruption_sensitivity}</Badge>
                  )}
                  {agent.max_call_duration_ms != null && (
                    <Badge variant="secondary" className="text-xs">Max: {Math.round(agent.max_call_duration_ms / 1000)}s</Badge>
                  )}
                  {agent.channel && (
                    <Badge variant="secondary" className="text-xs capitalize">{agent.channel}</Badge>
                  )}
                </div>

                {/* Last modified */}
                {agent.last_modification_timestamp && (
                  <p className="text-muted-foreground pt-1">
                    Updated: {new Date(agent.last_modification_timestamp).toLocaleDateString()}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default AgentsTab;
