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

    // Gather historical call data for this lead and similar leads
    const { data: leadCalls } = await supabase.from("calls").select("created_at, duration_seconds, call_successful, reached:leads!inner(reached, interested, status, state, time_preference)").eq("lead_id", lead_id).order("created_at", { ascending: false }).limit(50);

    const { data: lead } = await supabase.from("leads").select("state, time_preference, status").eq("id", lead_id).maybeSingle();

    // Get aggregate data: successful calls by hour across all leads
    const { data: allCalls } = await supabase.from("calls").select("created_at, call_successful, duration_seconds").gte("duration_seconds", 10).limit(500);

    const hourBuckets: Record<number, { total: number; successful: number }> = {};
    const dayBuckets: Record<number, { total: number; successful: number }> = {};
    for (const c of (allCalls || [])) {
      const d = new Date(c.created_at);
      const h = d.getUTCHours();
      const day = d.getUTCDay();
      if (!hourBuckets[h]) hourBuckets[h] = { total: 0, successful: 0 };
      if (!dayBuckets[day]) dayBuckets[day] = { total: 0, successful: 0 };
      hourBuckets[h].total++;
      dayBuckets[day].total++;
      if (c.call_successful) { hourBuckets[h].successful++; dayBuckets[day].successful++; }
    }

    const hourStats = Object.entries(hourBuckets).map(([h, v]) => `${h}:00 → ${v.total} calls, ${v.successful} successful (${Math.round(v.successful / v.total * 100)}%)`).join("\n");
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dayStats = Object.entries(dayBuckets).map(([d, v]) => `${dayNames[Number(d)]} → ${v.total} calls, ${v.successful} successful`).join("\n");

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages: [
          { role: "system", content: "You are a predictive analytics expert for call centers. Analyze call history data to predict optimal contact times." },
          { role: "user", content: `Lead info: state=${lead?.state || "unknown"}, time preference=${lead?.time_preference || "none"}, status=${lead?.status || "unknown"}\n\nPrevious calls to this lead: ${(leadCalls || []).length}\n\nHistorical success by hour (UTC):\n${hourStats}\n\nHistorical success by day:\n${dayStats}\n\nRecommend the best times to call this lead.` },
        ],
        tools: [{
          type: "function",
          function: {
            name: "predict_best_times",
            description: "Return predicted best times to call",
            parameters: {
              type: "object",
              properties: {
                best_hours: { type: "array", items: { type: "object", properties: { hour: { type: "integer" }, score: { type: "integer" }, reason: { type: "string" } }, required: ["hour", "score", "reason"] }, description: "Top 3 best hours (0-23 UTC)" },
                best_days: { type: "array", items: { type: "string" }, description: "Best days of week" },
                avoid_times: { type: "string", description: "Times to avoid and why" },
                confidence: { type: "string", enum: ["high", "medium", "low"], description: "Confidence level based on data available" },
                recommendation: { type: "string", description: "One-line recommendation" },
              },
              required: ["best_hours", "best_days", "confidence", "recommendation"],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "predict_best_times" } },
      }),
    });

    if (!aiRes.ok) {
      if (aiRes.status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (aiRes.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      throw new Error(`AI gateway error: ${aiRes.status}`);
    }

    const aiData = await aiRes.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No prediction data returned");

    return new Response(JSON.stringify(JSON.parse(toolCall.function.arguments)), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("ai-best-time error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
