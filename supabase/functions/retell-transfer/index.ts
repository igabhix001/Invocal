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

    const { call_id, transfer_number, lead_id, transfer_label } = await req.json();

    if (!call_id || !transfer_number) {
      return errorResponse("call_id and transfer_number are required", 400, req);
    }

    const response = await fetch(`https://api.retellai.com/v2/end-call/${call_id}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${retellApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        end_call_after_spoken: false,
        transfer_to: transfer_number,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return errorResponse(`Transfer failed: ${JSON.stringify(data)}`, response.status, req);
    }

    // Log the warm transfer as an audit note — scoped to org
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    await supabase.from('audit_logs').insert({
      user_id: ctx.userId,
      org_id: ctx.orgId,
      action: `Warm transfer initiated to ${transfer_label || transfer_number} (call: ${call_id})`,
      target: lead_id || null,
      level: 'info',
    });

    return jsonResponse({ success: true, data }, 200, req);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return errorResponse(message, 500, req);
  }
});
