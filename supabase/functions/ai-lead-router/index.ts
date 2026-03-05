import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { lead_id } = await req.json();
    if (!lead_id) return new Response(JSON.stringify({ error: "lead_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: lead } = await supabase.from("leads").select("*").eq("id", lead_id).maybeSingle();
    if (!lead) return new Response(JSON.stringify({ error: "Lead not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // Get all agents with their performance stats
    const { data: profiles } = await supabase.from("profiles").select("id, full_name");
    const { data: agentStatuses } = await supabase.from("agent_status").select("user_id, status");

    // Get call performance per agent
    const { data: agentCalls } = await supabase.from("calls").select("id, lead_id, sentiment_score, call_successful, duration_seconds, detected_intent, disposition, leads!inner(status, interested, reached)").limit(1000);

    // Build agent performance map
    const agentPerfMap: Record<string, { calls: number; successRate: number; avgSentiment: number; intents: string[] }> = {};
    for (const c of (agentCalls || [])) {
      // Find which agent owns this lead
      const { data: ownerLead } = await supabase.from("leads").select("user_id").eq("id", c.lead_id).maybeSingle();
      if (!ownerLead) continue;
      const uid = ownerLead.user_id;
      if (!agentPerfMap[uid]) agentPerfMap[uid] = { calls: 0, successRate: 0, avgSentiment: 0, intents: [] };
      agentPerfMap[uid].calls++;
      if (c.call_successful) agentPerfMap[uid].successRate++;
      if (c.sentiment_score) agentPerfMap[uid].avgSentiment += c.sentiment_score;
      if (c.detected_intent) agentPerfMap[uid].intents.push(c.detected_intent);
    }

    // Normalize
    for (const [uid, perf] of Object.entries(agentPerfMap)) {
      perf.successRate = perf.calls > 0 ? Math.round(perf.successRate / perf.calls * 100) : 0;
      perf.avgSentiment = perf.calls > 0 ? Math.round(perf.avgSentiment / perf.calls) : 50;
    }

    const onlineAgents = (agentStatuses || []).filter(a => a.status === "online").map(a => a.user_id);
    const agentSummary = (profiles || []).filter(p => onlineAgents.includes(p.id) || agentPerfMap[p.id]).map(p => {
      const perf = agentPerfMap[p.id] || { calls: 0, successRate: 0, avgSentiment: 50, intents: [] };
      const intentCounts: Record<string, number> = {};
      perf.intents.forEach(i => { intentCounts[i] = (intentCounts[i] || 0) + 1; });
      return `${p.full_name || p.id} (online=${onlineAgents.includes(p.id)}, calls=${perf.calls}, success=${perf.successRate}%, sentiment=${perf.avgSentiment}, top_intents=${Object.entries(intentCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}:${v}`).join(",")})`;
    }).join("\n");

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages: [
          { role: "system", content: "You are an AI lead routing engine. Match leads to the best available agent based on skills, performance, and lead characteristics." },
          { role: "user", content: `Lead: ${lead.first_name} ${lead.last_name}, reason=${lead.reason || "unknown"}, status=${lead.status}, score=${lead.ai_score || "unscored"}, interested=${lead.interested || "unknown"}\n\nAvailable agents:\n${agentSummary}\n\nRoute this lead to the best agent.` },
        ],
        tools: [{
          type: "function",
          function: {
            name: "route_lead",
            description: "Route lead to best agent",
            parameters: {
              type: "object",
              properties: {
                agent_name: { type: "string", description: "Name of recommended agent" },
                reasoning: { type: "string", description: "Why this agent is the best fit" },
                confidence: { type: "string", enum: ["high", "medium", "low"] },
                alternative_agent: { type: "string", description: "Backup agent name" },
              },
              required: ["agent_name", "reasoning", "confidence"],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "route_lead" } },
      }),
    });

    if (!aiRes.ok) {
      if (aiRes.status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (aiRes.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      throw new Error(`AI gateway error: ${aiRes.status}`);
    }

    const aiData = await aiRes.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No routing data returned");

    const routing = JSON.parse(toolCall.function.arguments);

    // Find the agent profile and auto-assign if found
    const matchedAgent = (profiles || []).find(p => p.full_name?.toLowerCase().includes(routing.agent_name?.toLowerCase()));
    if (matchedAgent) {
      await supabase.from("leads").update({ assigned_to: matchedAgent.id }).eq("id", lead_id);
      routing.agent_id = matchedAgent.id;
      routing.auto_assigned = true;
    }

    return new Response(JSON.stringify(routing), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("ai-lead-router error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
