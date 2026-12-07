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

    const { call_id, agency_id, sub_account_id } = await req.json();

    if (!call_id) {
      return new Response(
        JSON.stringify({ error: "call_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const retellCtx = await resolveRetellContext(supabase, {
      userId: caller.userId,
      isServiceRole: caller.isServiceRole,
      agencyId: agency_id || null,
      subAccountId: sub_account_id || null,
      retellCallId: call_id,
    });

    if (!retellCtx.ok) {
      return new Response(
        JSON.stringify({ error: retellCtx.error, code: retellCtx.code }),
        { status: retellCtx.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const response = await fetch(`https://api.retellai.com/v2/delete-call/${call_id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${retellCtx.retellApiKey}`,
      },
    });

    let data = {};
    if (response.status !== 204) {
      const text = await response.text();
      try { data = JSON.parse(text); } catch { data = { raw: text }; }
    }

    await supabase.from("active_calls").delete().eq("retell_call_id", call_id);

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
