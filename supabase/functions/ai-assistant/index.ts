import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { isRateLimited } from "../_shared/rate-limit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    if (await isRateLimited('ai-assistant', clientIp, 15, 60)) {
      return new Response(
        JSON.stringify({ error: 'Too many requests. Please try again later.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const { type, lead, transcript, messages } = await req.json();

    let systemPrompt = "";
    let userPrompt = "";
    let tools: any[] | undefined;
    let toolChoice: any | undefined;

    if (type === "summarize") {
      systemPrompt = "You are a call center analyst. Summarize call transcripts into 1-2 concise sentences capturing the key outcome and next steps.";
      userPrompt = `Summarize this call transcript:\n\n${transcript}`;
    } else if (type === "score") {
      systemPrompt = "You are a lead scoring expert. Analyze the lead data and assign a conversion score from 0-100 based on engagement signals.";
      userPrompt = `Score this lead:\nName: ${lead.first_name} ${lead.last_name}\nReason: ${lead.reason}\nStatus: ${lead.status}\nReached: ${lead.reached}\nInterested: ${lead.interested}\nConsent: ${lead.consent}\nNotes: ${lead.note}`;
      tools = [{
        type: "function",
        function: {
          name: "set_lead_score",
          description: "Set the lead conversion score and reasoning",
          parameters: {
            type: "object",
            properties: {
              score: { type: "integer", description: "Score from 0-100" },
              reasoning: { type: "string", description: "Brief explanation of the score" },
            },
            required: ["score", "reasoning"],
            additionalProperties: false,
          },
        },
      }];
      toolChoice = { type: "function", function: { name: "set_lead_score" } };
    } else if (type === "chat") {
      systemPrompt = `You are an AI call prep assistant for a sales team. Help agents prepare for calls by analyzing lead data and suggesting talking points. Be concise and actionable.
      
Current lead context:
Name: ${lead?.first_name || "Unknown"} ${lead?.last_name || ""}
Phone: ${lead?.phone || "N/A"}
Reason: ${lead?.reason || "N/A"}
Status: ${lead?.status || "N/A"}
Reached: ${lead?.reached || "N/A"}
Interested: ${lead?.interested || "N/A"}
Notes: ${lead?.note || "None"}`;
      
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: systemPrompt },
            ...(messages || []),
          ],
          stream: true,
        }),
      });

      if (!response.ok) {
        const status = response.status;
        if (status === 429) {
          return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
            status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (status === 402) {
          return new Response(JSON.stringify({ error: "AI credits exhausted. Please add funds." }), {
            status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        throw new Error(`AI gateway error: ${status}`);
      }

      return new Response(response.body, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    } else {
      return new Response(JSON.stringify({ error: "Invalid type. Use: summarize, score, or chat" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Non-streaming request for summarize and score
    const body: any = {
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    };

    if (tools) {
      body.tools = tools;
      body.tool_choice = toolChoice;
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const status = response.status;
      if (status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add funds." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();

    if (type === "score") {
      const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
      if (toolCall) {
        const args = JSON.parse(toolCall.function.arguments);
        return new Response(JSON.stringify({ score: args.score, reasoning: args.reasoning }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const content = data.choices?.[0]?.message?.content || "";
    return new Response(JSON.stringify({ result: content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-assistant error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
