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

    const { call_id } = await req.json();
    if (!call_id) return new Response(JSON.stringify({ error: "call_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(supabaseUrl, serviceKey);

    // Fetch the call with transcript
    const { data: call, error: callErr } = await sb
      .from("calls")
      .select("id, transcript, lead_id, direction, duration_seconds, disposition")
      .eq("id", call_id)
      .single();

    if (callErr || !call) throw new Error("Call not found");
    if (!call.transcript || call.transcript.trim().length < 20) {
      return new Response(JSON.stringify({ summary: "No transcript available for summarization." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Generate summary via AI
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
            content: "You are a call center analyst. Generate a concise 2-3 sentence summary of the call capturing: the purpose, key outcome, and any follow-up actions needed. Also suggest a disposition if not already set.",
          },
          {
            role: "user",
            content: `Call direction: ${call.direction}\nDuration: ${call.duration_seconds || 0}s\nCurrent disposition: ${call.disposition || "none"}\n\nTranscript:\n${call.transcript}`,
          },
        ],
        tools: [{
          type: "function",
          function: {
            name: "set_call_summary",
            description: "Set the call summary, suggested disposition, and sentiment",
            parameters: {
              type: "object",
              properties: {
                summary: { type: "string", description: "2-3 sentence call summary" },
                suggested_disposition: { type: "string", enum: ["Interested", "Not Interested", "Callback", "Voicemail", "No Answer", "Wrong Number", "DNC", "Sold"], description: "Suggested call disposition" },
                sentiment: { type: "string", enum: ["positive", "neutral", "negative"], description: "Overall call sentiment" },
              },
              required: ["summary", "suggested_disposition", "sentiment"],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "set_call_summary" } },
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

    // Update the call with AI-generated data
    const updateData: any = {};
    if (args.summary) updateData.session_outcome = args.summary;
    if (args.sentiment) updateData.user_sentiment = args.sentiment;
    if (!call.disposition && args.suggested_disposition) updateData.disposition = args.suggested_disposition;

    if (Object.keys(updateData).length > 0) {
      await sb.from("calls").update(updateData).eq("id", call_id);
    }

    return new Response(JSON.stringify({
      summary: args.summary,
      disposition: args.suggested_disposition,
      sentiment: args.sentiment,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-call-summary error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
