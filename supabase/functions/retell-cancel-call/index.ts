import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getOrgContext } from "../_shared/org-context.ts";
import { handleCors, jsonResponse, errorResponse } from "../_shared/cors.ts";

serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    const ctx = await getOrgContext(req);
    if (!ctx) {
      return errorResponse("Unauthorized - please log in", 401, req);
    }

    const retellApiKey = ctx.apiKeys.retell_api_key;
    if (!retellApiKey) {
      return errorResponse("RETELL_API_KEY not configured for this organization", 500, req);
    }

    const { call_id } = await req.json();

    if (!call_id) {
      return errorResponse("call_id is required", 400, req);
    }

    const response = await fetch(`https://api.retellai.com/v2/delete-call/${call_id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${retellApiKey}`,
      },
    });

    let data = {};
    if (response.status !== 204) {
      const text = await response.text();
      try { data = JSON.parse(text); } catch { data = { raw: text }; }
    }

    // Also clean up active_calls
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);
    await supabase.from('active_calls').delete().eq('retell_call_id', call_id);

    return jsonResponse({ success: true, data }, 200, req);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return errorResponse(message, 500, req);
  }
});
