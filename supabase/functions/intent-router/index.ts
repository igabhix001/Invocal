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
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const { type, transcript, call_id, lead_context } = await req.json();

    if (type === "classify_intent") {
      // Classify the intent from initial conversation or lead context
      const prompt = lead_context
        ? `Based on this lead context, classify the likely call intent:\nName: ${lead_context.first_name} ${lead_context.last_name}\nReason: ${lead_context.reason}\nStatus: ${lead_context.status}\nNotes: ${lead_context.note}`
        : `Classify the intent of this call transcript:\n\n${transcript}`;

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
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
              content: `You are a call intent classifier for a business call center. Classify the call intent into exactly one of these categories:
- sales_inquiry: Interested in buying, pricing, demos
- support: Need help with an issue, troubleshooting
- billing: Invoice, payment, refund questions
- existing_customer: Current customer checking in, reorder
- wrong_number: Reached wrong business
- emergency: Urgent/time-sensitive issue
- general_inquiry: General questions, information requests
- unknown: Cannot determine intent`,
            },
            { role: "user", content: prompt },
          ],
          tools: [{
            type: "function",
            function: {
              name: "classify_intent",
              description: "Classify the call intent with confidence score",
              parameters: {
                type: "object",
                properties: {
                  intent: {
                    type: "string",
                    enum: ["sales_inquiry", "support", "billing", "existing_customer", "wrong_number", "emergency", "general_inquiry", "unknown"],
                  },
                  confidence: { type: "number", description: "Confidence 0-1" },
                  reasoning: { type: "string", description: "Brief reasoning" },
                  suggested_greeting: { type: "string", description: "Personalized greeting based on context" },
                },
                required: ["intent", "confidence", "reasoning"],
                additionalProperties: false,
              },
            },
          }],
          tool_choice: { type: "function", function: { name: "classify_intent" } },
        }),
      });

      if (!response.ok) {
        const status = response.status;
        if (status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        if (status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        throw new Error(`AI gateway error: ${status}`);
      }

      const data = await response.json();
      const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];

      if (toolCall) {
        const args = JSON.parse(toolCall.function.arguments);
        return new Response(JSON.stringify(args), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ intent: "unknown", confidence: 0, reasoning: "Could not parse" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (type === "analyze_call") {
      // Full post-call analysis: intent + sentiment + quality
      if (!transcript) {
        return new Response(JSON.stringify({ error: "transcript is required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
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
              content: "You are a call center QA analyst. Analyze the call transcript and extract intent, sentiment, and quality metrics.",
            },
            { role: "user", content: `Analyze this call transcript:\n\n${transcript}` },
          ],
          tools: [{
            type: "function",
            function: {
              name: "analyze_call",
              description: "Full call analysis",
              parameters: {
                type: "object",
                properties: {
                  intent: {
                    type: "string",
                    enum: ["sales_inquiry", "support", "billing", "existing_customer", "wrong_number", "emergency", "general_inquiry", "unknown"],
                  },
                  intent_confidence: { type: "number" },
                  sentiment_score: { type: "integer", description: "Sentiment -100 (very negative) to 100 (very positive)" },
                  call_quality_score: { type: "integer", description: "Quality 0-100 based on agent performance" },
                  key_topics: { type: "array", items: { type: "string" } },
                  objections_detected: { type: "array", items: { type: "string" } },
                  action_items: { type: "array", items: { type: "string" } },
                  summary: { type: "string" },
                },
                required: ["intent", "intent_confidence", "sentiment_score", "call_quality_score", "summary"],
                additionalProperties: false,
              },
            },
          }],
          tool_choice: { type: "function", function: { name: "analyze_call" } },
        }),
      });

      if (!response.ok) {
        const status = response.status;
        if (status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        if (status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        throw new Error(`AI gateway error: ${status}`);
      }

      const data = await response.json();
      const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];

      if (toolCall) {
        const args = JSON.parse(toolCall.function.arguments);

        // Update call record if call_id provided
        if (call_id) {
          const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
          const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
          const supabase = createClient(supabaseUrl, supabaseKey);

          await supabase.from("calls").update({
            detected_intent: args.intent,
            intent_confidence: args.intent_confidence,
            sentiment_score: args.sentiment_score,
            call_quality_score: args.call_quality_score,
          }).eq("id", call_id);
        }

        return new Response(JSON.stringify(args), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ error: "Analysis failed" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (type === "get_script") {
      // Return the matching script for a given intent
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseKey);

      const { intent } = await req.json().catch(() => ({ intent: "general_inquiry" }));

      const { data: scripts } = await supabase
        .from("call_scripts")
        .select("*")
        .eq("intent", intent || "general_inquiry")
        .eq("is_active", true)
        .limit(1);

      return new Response(JSON.stringify({ script: scripts?.[0] || null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid type. Use: classify_intent, analyze_call, get_script" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("intent-router error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
