import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { authenticateCaller, resolveRetellContext } from "../_shared/retell.ts";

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
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const caller = await authenticateCaller(req, supabase);
    if (!caller) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { call_id, transfer_number, user_id, lead_id, transfer_label, agency_id, sub_account_id } = await req.json();

    if (!call_id || !transfer_number) {
      return new Response(
        JSON.stringify({ error: "call_id and transfer_number are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const retellCtx = await resolveRetellContext(supabase, {
      userId: caller.userId,
      isServiceRole: caller.isServiceRole,
      agencyId: agency_id || null,
      subAccountId: sub_account_id || null,
      leadId: lead_id || null,
      retellCallId: call_id,
    });

    if (!retellCtx.ok) {
      return new Response(
        JSON.stringify({ error: retellCtx.error, code: retellCtx.code }),
        { status: retellCtx.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const response = await fetch(`https://api.retellai.com/v2/end-call/${call_id}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${retellCtx.retellApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        end_call_after_spoken: false,
        transfer_to: transfer_number,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return new Response(
        JSON.stringify({ error: "Transfer failed", details: data }),
        { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const actorId = caller.userId || user_id;
    if (actorId) {
      await supabase.from("audit_logs").insert({
        user_id: actorId,
        action: `Warm transfer initiated to ${transfer_label || transfer_number} (call: ${call_id})`,
        target: lead_id || null,
        level: "info",
      });
    }

    return new Response(
      JSON.stringify({ success: true, data }),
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
