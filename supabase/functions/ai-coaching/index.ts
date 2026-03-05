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
    const { call_id } = await req.json();
    if (!call_id) return new Response(JSON.stringify({ error: "call_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: call } = await supabase.from("calls").select("*, leads(first_name, last_name, status, interested, reached)").eq("id", call_id).maybeSingle();
    if (!call || !call.transcript) return new Response(JSON.stringify({ error: "Call not found or no transcript" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are an expert call center coach. Analyze this call transcript and provide actionable coaching feedback. Use the tool to return structured coaching data.`,
          },
          {
            role: "user",
            content: `Transcript:\n${call.transcript.slice(0, 6000)}\n\nCall duration: ${call.duration_seconds}s\nSentiment: ${call.user_sentiment || "unknown"}\nOutcome: ${call.disposition || "none"}\nLead status: ${call.leads?.status || "unknown"}\nLead interested: ${call.leads?.interested || "unknown"}`,
          },
        ],
        tools: [{
          type: "function",
          function: {
            name: "provide_coaching",
            description: "Provide structured call coaching feedback",
            parameters: {
              type: "object",
              properties: {
                overall_grade: { type: "string", enum: ["A", "B", "C", "D", "F"], description: "Overall performance grade" },
                strengths: { type: "array", items: { type: "string" }, description: "2-3 things done well" },
                improvements: { type: "array", items: { type: "string" }, description: "2-3 areas to improve" },
                suggested_phrases: { type: "array", items: { type: "string" }, description: "2-3 better phrases to use" },
                talk_ratio_assessment: { type: "string", description: "Assessment of agent vs customer talk ratio" },
                objection_handling: { type: "string", description: "How well objections were handled" },
                closing_technique: { type: "string", description: "Assessment of closing technique used" },
              },
              required: ["overall_grade", "strengths", "improvements", "suggested_phrases"],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "provide_coaching" } },
      }),
    });

    if (!aiRes.ok) {
      if (aiRes.status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (aiRes.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      throw new Error(`AI gateway error: ${aiRes.status}`);
    }

    const aiData = await aiRes.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No coaching data returned");

    const coaching = JSON.parse(toolCall.function.arguments);
    return new Response(JSON.stringify(coaching), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("ai-coaching error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
