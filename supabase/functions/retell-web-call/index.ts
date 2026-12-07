import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { authenticateCaller, isRetellBalanceError, resolveRetellContext } from "../_shared/retell.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const caller = await authenticateCaller(req, supabase);
    if (!caller || !caller.userId) {
      return new Response(
        JSON.stringify({ error: "Unauthorized: valid bearer token required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { agent_id, metadata, agency_id, sub_account_id } = await req.json().catch(() => ({}));

    const retellCtx = await resolveRetellContext(supabase, {
      userId: caller.userId,
      isServiceRole: caller.isServiceRole,
      agencyId: agency_id || metadata?.agency_id || null,
      subAccountId: sub_account_id || metadata?.sub_account_id || null,
      leadId: metadata?.lead_id || null,
    });

    if (!retellCtx.ok) {
      return new Response(
        JSON.stringify({ error: retellCtx.error, code: retellCtx.code }),
        { status: retellCtx.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    let retellAgentId = agent_id;
    if (!retellAgentId) {
      const { data } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "retell_agent_id")
        .maybeSingle();
      retellAgentId = data?.value || Deno.env.get("RETELL_AGENT_ID");
    }

    if (!retellAgentId) {
      return new Response(
        JSON.stringify({ error: "RETELL_AGENT_ID not configured. Set it in Settings." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const response = await fetch("https://api.retellai.com/v2/create-web-call", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${retellCtx.retellApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agent_id: retellAgentId,
        metadata: {
          ...(metadata || {}),
          requesting_user_id: caller.userId,
          agency_id: retellCtx.agencyId,
          sub_account_id: retellCtx.subAccountId,
        },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      if (isRetellBalanceError(response.status, data)) {
        return new Response(
          JSON.stringify({
            error: "Agency Retell account has insufficient balance. Please top up Retell AI account balance to place calls.",
            code: "RETELL_INSUFFICIENT_BALANCE",
            details: data,
          }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ error: "Retell API error", details: data }),
        { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ success: true, access_token: data.access_token, call_id: data.call_id }),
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
