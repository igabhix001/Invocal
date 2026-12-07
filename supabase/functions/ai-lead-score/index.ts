import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const { lead_id } = await req.json();
    if (!lead_id) return new Response(JSON.stringify({ error: "lead_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(supabaseUrl, serviceKey);

    // Fetch lead + call history + SMS history
    const [leadRes, callsRes, smsRes] = await Promise.all([
      sb.from("leads").select("*").eq("id", lead_id).single(),
      sb.from("calls").select("direction, duration_seconds, disposition, user_sentiment, created_at").eq("lead_id", lead_id).order("created_at", { ascending: false }).limit(20),
      sb.from("sms_messages").select("direction, created_at").eq("lead_id", lead_id).limit(50),
    ]);

    if (leadRes.error || !leadRes.data) throw new Error("Lead not found");
    const lead = leadRes.data;
    const calls = callsRes.data || [];
    const smsMessages = smsRes.data || [];

    // Build context for AI
    const callSummary = calls.length > 0
      ? calls.map((c: any) => `${c.direction} call, ${c.duration_seconds || 0}s, disposition: ${c.disposition || "none"}, sentiment: ${c.user_sentiment || "unknown"}`).join("\n")
      : "No call history";

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are a lead scoring expert for a sales call center. Analyze all available data and assign a conversion probability score from 0-100.

Scoring factors to consider:
- Contact engagement (calls answered, SMS replies, call duration)
- Expressed interest level
- Number of touchpoints
- Sentiment from calls
- Recency of interaction
- Whether they've been reached
- Consent status`,
          },
          {
            role: "user",
            content: `Lead: ${lead.first_name} ${lead.last_name || ""}
Status: ${lead.status}
Reached: ${lead.reached || "unknown"}
Interested: ${lead.interested || "unknown"}
Consent: ${lead.consent}
Reason: ${lead.reason || "none"}
Notes: ${lead.note || "none"}
Source: ${lead.source}
Total calls: ${calls.length}
Total SMS: ${smsMessages.length}
Inbound SMS: ${smsMessages.filter((s: any) => s.direction === "inbound").length}

Call history:
${callSummary}`,
          },
        ],
        tools: [{
          type: "function",
          function: {
            name: "set_lead_score",
            description: "Set the lead's AI conversion score",
            parameters: {
              type: "object",
              properties: {
                score: { type: "integer", description: "Score from 0 to 100" },
                reasoning: { type: "string", description: "Brief explanation of the score" },
                recommended_action: { type: "string", enum: ["call_now", "schedule_followup", "send_sms", "nurture", "deprioritize"], description: "Recommended next action" },
              },
              required: ["score", "reasoning", "recommended_action"],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "set_lead_score" } },
      }),
    });

    if (!aiResp.ok) {
      if (aiResp.status === 429) return new Response(JSON.stringify({ error: "Rate limited" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (aiResp.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      throw new Error(`AI error: ${aiResp.status}`);
    }

    const aiData = await aiResp.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("AI did not return structured response");

    const args = JSON.parse(toolCall.function.arguments);

    // Update lead with AI score
    await sb.from("leads").update({
      ai_score: args.score,
      ai_summary: `${args.reasoning} | Action: ${args.recommended_action}`,
    }).eq("id", lead_id);

    return new Response(JSON.stringify({
      score: args.score,
      reasoning: args.reasoning,
      recommended_action: args.recommended_action,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-lead-score error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
