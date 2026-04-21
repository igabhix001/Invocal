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

    const { call_id, voicemail_message } = await req.json();

    if (!call_id) {
      return errorResponse("call_id is required", 400, req);
    }

    const response = await fetch(`https://api.retellai.com/v2/update-call/${call_id}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${retellApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        custom_data: {
          action: "voicemail_drop",
          message: voicemail_message || "Hi, this is a follow-up call. Please call us back at your earliest convenience. Thank you!",
        },
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      return errorResponse(`Retell API error: ${JSON.stringify(errorData)}`, response.status, req);
    }

    const data = await response.json();
    return jsonResponse({ success: true, data }, 200, req);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return errorResponse(message, 500, req);
  }
});
