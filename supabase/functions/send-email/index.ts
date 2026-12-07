import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { isRateLimited } from "../_shared/rate-limit.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    if (await isRateLimited('send-email', clientIp, 20, 60)) {
      return new Response(
        JSON.stringify({ error: 'Too many requests. Please try again later.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { to_email, to_name, subject, body, template_id, brand_name, support_email } = await req.json();

    if (!to_email || !subject || !body) {
      return new Response(JSON.stringify({ error: "Missing to_email, subject, or body" }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Use Lovable AI to generate a polished HTML email from the body text
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    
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
            content: `Format this email body as HTML:\n\nBrand: ${brand_name || "INVOCAL"}\nTo: ${to_name || to_email}\nSubject: ${subject}\nSupport Email: ${support_email || ""}\n\n${body}`,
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
      await fetch(
        `${supabaseUrl}/rest/v1/rpc/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      ).catch(() => {});
      
      // Simple increment via update
      const getRes = await fetch(
        `${supabaseUrl}/rest/v1/email_templates?id=eq.${template_id}&select=sends_count`,
        { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } }
      );
      const templates = await getRes.json();
      const current = templates?.[0]?.sends_count || 0;
      await fetch(
        `${supabaseUrl}/rest/v1/email_templates?id=eq.${template_id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            Prefer: "return=minimal",
          },
          body: JSON.stringify({ sends_count: current + 1 }),
        }
      );
    }

    // Send email via Resend
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    
    if (!resendApiKey) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "RESEND_API_KEY not configured. Add it to your Supabase environment variables.",
          html: htmlBody 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: support_email
          ? `${brand_name || "INVOCAL"} <${support_email}>`
          : Deno.env.get("RESEND_FROM_EMAIL") || `${brand_name || "INVOCAL"} <onboarding@resend.dev>`,
        to: [to_email],
        subject: subject,
        html: htmlBody,
      }),
    });

    if (!resendRes.ok) {
      const errorData = await resendRes.json();
      throw new Error(`Resend API error: ${errorData.message || 'Unknown error'}`);
    }

    const resendData = await resendRes.json();

    return new Response(
      JSON.stringify({ 
        success: true, 
        messageId: resendData.id,
        message: "Email sent successfully via Resend" 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (e: any) {
    console.error('Error in send-email:', e);
    return new Response(JSON.stringify({ error: e.message || 'Failed to send email' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
