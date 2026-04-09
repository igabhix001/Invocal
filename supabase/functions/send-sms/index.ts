import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isRateLimited } from "../_shared/rate-limit.ts";
import { getOrgContext, incrementUsage, checkUsageLimit } from "../_shared/org-context.ts";
import { handleCors, jsonResponse, errorResponse } from "../_shared/cors.ts";
import { validatePhone, validateSmsBody } from "../_shared/validation.ts";

serve(async (req) => {
  // Handle CORS preflight
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    // Get organization context
    const ctx = await getOrgContext(req);
    if (!ctx) {
      return errorResponse("Unauthorized - please log in", 401, req);
    }

    // Check usage limits
    if (!checkUsageLimit(ctx, 'sms')) {
      return errorResponse("Monthly SMS limit reached. Please upgrade your plan.", 429, req);
    }

    // Rate limiting per org
    if (await isRateLimited(`send-sms:${ctx.orgId}`, ctx.userId, 30, 60)) {
      return errorResponse("Too many requests. Please try again later.", 429, req);
    }

    const { to, body, lead_id, brand_name } = await req.json();

    // Validate inputs
    const phoneResult = validatePhone(to);
    if (!phoneResult.success) {
      return errorResponse(phoneResult.error!, 400, req);
    }

    const bodyResult = validateSmsBody(body);
    if (!bodyResult.success) {
      return errorResponse(bodyResult.error!, 400, req);
    }

    // Get Twilio credentials from org or fallback to env
    const accountSid = ctx.apiKeys.twilio_account_sid;
    const authToken = ctx.apiKeys.twilio_auth_token;
    const fromNumber = ctx.apiKeys.twilio_phone_number;

    if (!accountSid || !authToken || !fromNumber) {
      return errorResponse("Twilio credentials not configured. Please add your Twilio API keys in Organization Settings.", 400, req);
    }

    // Use validated and normalized phone
    const phone = phoneResult.data!;

    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
    // Prefix message with brand name if provided
    const messageBody = brand_name ? `[${brand_name}] ${bodyResult.data}` : bodyResult.data!;
    const params = new URLSearchParams({
      To: phone,
      From: fromNumber,
      Body: messageBody,
    });

    const twilioRes = await fetch(twilioUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: "Basic " + btoa(`${accountSid}:${authToken}`),
      },
      body: params.toString(),
    });

    const result = await twilioRes.json();

    if (!twilioRes.ok) {
      return errorResponse(result.message || "Twilio error", 400, req);
    }

    // Save to DB with org_id
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    await supabase.from("sms_messages").insert({
      user_id: ctx.userId,
      org_id: ctx.orgId,
      lead_id: lead_id || null,
      direction: "outbound",
      body: bodyResult.data,
      status: result.status || "sent",
    });

    // Increment usage counter
    await incrementUsage(ctx.orgId, 'sms');

    return jsonResponse({ success: true, sid: result.sid }, 200, req);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return errorResponse(message, 500, req);
  }
});
