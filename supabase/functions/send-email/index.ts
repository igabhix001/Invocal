import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isRateLimited } from "../_shared/rate-limit.ts";
import { getOrgContext } from "../_shared/org-context.ts";
import { handleCors, jsonResponse, errorResponse } from "../_shared/cors.ts";
import { validateEmail, validateString } from "../_shared/validation.ts";

serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    // Get organization context
    const ctx = await getOrgContext(req);
    if (!ctx) {
      return errorResponse("Unauthorized - please log in", 401, req);
    }

    // Rate limiting per org
    if (await isRateLimited(`send-email:${ctx.orgId}`, ctx.userId, 20, 60)) {
      return errorResponse("Too many requests. Please try again later.", 429, req);
    }

    const { to_email, to_name, subject, body, template_id, brand_name, support_email } = await req.json();

    // Validate inputs
    const emailResult = validateEmail(to_email);
    if (!emailResult.success) {
      return errorResponse(emailResult.error!, 400, req);
    }

    const subjectResult = validateString(subject, { minLength: 1, maxLength: 200, fieldName: 'Subject' });
    if (!subjectResult.success) {
      return errorResponse(subjectResult.error!, 400, req);
    }

    const bodyResult = validateString(body, { minLength: 1, maxLength: 50000, fieldName: 'Body' });
    if (!bodyResult.success) {
      return errorResponse(bodyResult.error!, 400, req);
    }

    // Use Lovable AI to generate a polished HTML email from the body text
    const lovableApiKey = ctx.apiKeys.openai_api_key || Deno.env.get("LOVABLE_API_KEY");
    
    const aiRes = await fetch("https://api.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableApiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages: [
          {
            role: "system",
            content: "You are an email formatter. Convert the given plain text email body into clean, professional HTML email markup. Keep it simple with inline styles. Include any provided brand name in the header and support email in the footer. Return ONLY the HTML, no explanations.",
          },
          {
            role: "user",
            content: `Format this email body as HTML:\n\nBrand: ${brand_name || "Black Box Agent"}\nTo: ${to_name || to_email}\nSubject: ${subject}\nSupport Email: ${support_email || ""}\n\n${body}`,
          },
        ],
      }),
    });

    let htmlBody = body;
    if (aiRes.ok) {
      const aiData = await aiRes.json();
      htmlBody = aiData.choices?.[0]?.message?.content || body;
    }

    // Increment sends_count on template
    if (template_id) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, serviceKey);
      
      // Increment template send count
      const { data: template } = await supabase
        .from("email_templates")
        .select("sends_count")
        .eq("id", template_id)
        .single();
      
      if (template) {
        await supabase
          .from("email_templates")
          .update({ sends_count: (template.sends_count || 0) + 1 })
          .eq("id", template_id);
      }
    }

    // Get Resend API key from org or fallback to env
    const resendApiKey = ctx.apiKeys.resend_api_key || Deno.env.get("RESEND_API_KEY");
    
    if (!resendApiKey) {
      return errorResponse("Resend API key not configured. Please add it in Organization Settings.", 400, req);
    }

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: support_email || Deno.env.get("RESEND_FROM_EMAIL") || "INVOCAL <onboarding@resend.dev>",
        to: [emailResult.data],
        subject: subjectResult.data,
        html: htmlBody,
      }),
    });

    if (!resendRes.ok) {
      const errorData = await resendRes.json();
      return errorResponse(`Resend API error: ${errorData.message || 'Unknown error'}`, 400, req);
    }

    const resendData = await resendRes.json();

    return jsonResponse({ 
      success: true, 
      messageId: resendData.id,
      message: "Email sent successfully" 
    }, 200, req);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to send email";
    return errorResponse(message, 500, req);
  }
});
