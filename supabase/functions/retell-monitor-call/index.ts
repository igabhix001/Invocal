import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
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

    const response = await fetch(`https://api.retellai.com/v2/get-call/${call_id}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${retellApiKey}`,
      },
    });

    const text = await response.text();
    let data: Record<string, unknown> = {};
    try { data = JSON.parse(text); } catch { data = { raw: text }; }

    if (!response.ok) {
      return errorResponse(`Retell API error: ${JSON.stringify(data)}`, response.status, req);
    }

    return jsonResponse({ success: true, data }, 200, req);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return errorResponse(message, 500, req);
  }
});
