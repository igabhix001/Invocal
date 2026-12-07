import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { authenticateCaller, resolveRetellContext } from "../_shared/retell.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const caller = await authenticateCaller(req, supabase);
    if (!caller) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const body = await req.json().catch(() => ({}));
    const { action, agent_id, updates, llm_id, llm_updates, agency_id, sub_account_id } = body;

    const retellCtx = await resolveRetellContext(supabase, {
      userId: caller.userId,
      isServiceRole: caller.isServiceRole,
      agencyId: agency_id || null,
      subAccountId: sub_account_id || null,
    });

    if (!retellCtx.ok) {
      return new Response(
        JSON.stringify({ error: retellCtx.error, code: retellCtx.code }),
        { status: retellCtx.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const retellFetch = async (url: string, options: RequestInit = {}) => {
      const response = await fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${retellCtx.retellApiKey}`,
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
      });
      const data = await response.json();
      if (!response.ok) {
        return { ok: false, status: response.status, data };
      }
      return { ok: true, status: response.status, data };
    };

    if (action === "update" && agent_id) {
      const result = await retellFetch(`https://api.retellai.com/update-agent/${agent_id}`, {
        method: "PATCH",
        body: JSON.stringify(updates || {}),
      });
      if (!result.ok) {
        return new Response(
          JSON.stringify({ error: "Retell API error", details: result.data }),
          { status: result.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ success: true, agent: result.data }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (action === "get" && agent_id) {
      const result = await retellFetch(`https://api.retellai.com/get-agent/${agent_id}`, { method: "GET" });
      if (!result.ok) {
        return new Response(
          JSON.stringify({ error: "Retell API error", details: result.data }),
          { status: result.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ agent: result.data }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (action === "get-llm" && llm_id) {
      const result = await retellFetch(`https://api.retellai.com/get-retell-llm/${llm_id}`, { method: "GET" });
      if (!result.ok) {
        return new Response(
          JSON.stringify({ error: "Retell API error", details: result.data }),
          { status: result.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ llm: result.data }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (action === "update-llm" && llm_id) {
      const result = await retellFetch(`https://api.retellai.com/update-retell-llm/${llm_id}`, {
        method: "PATCH",
        body: JSON.stringify(llm_updates || {}),
      });
      if (!result.ok) {
        return new Response(
          JSON.stringify({ error: "Retell API error", details: result.data }),
          { status: result.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ success: true, llm: result.data }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const result = await retellFetch("https://api.retellai.com/list-agents", { method: "GET" });
    if (!result.ok) {
      return new Response(
        JSON.stringify({ error: "Retell API error", details: result.data }),
        { status: result.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ agents: result.data }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
