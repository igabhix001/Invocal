import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { list_id, template_id, subject, from_email, from_name } = await req.json();

    if (!list_id && !template_id) {
      return new Response(
        JSON.stringify({ error: 'Either list_id or template_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      return new Response(
        JSON.stringify({ 
          error: "RESEND_API_KEY not configured in Supabase environment variables" 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get template if template_id provided
    let emailTemplate = null;
    if (template_id) {
      const { data } = await supabase
        .from('email_templates')
        .select('*')
        .eq('id', template_id)
        .single();
      emailTemplate = data;
    }

    // Get leads from list
    let leads = [];
    if (list_id) {
      const { data: members } = await supabase
        .from('list_members')
        .select('lead_id')
        .eq('list_id', list_id);

      if (members && members.length > 0) {
        const leadIds = members.map(m => m.lead_id);
        const { data: leadsData } = await supabase
          .from('leads')
          .select('id, first_name, last_name, email')
          .in('id', leadIds)
          .not('email', 'is', null)
          .neq('email', '');
        
        leads = leadsData || [];
      }
    }

    if (leads.length === 0) {
      return new Response(
        JSON.stringify({ 
          error: 'No leads with email addresses found in this list',
          sent: 0,
          failed: 0
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Prepare email content
    const emailSubject = subject || emailTemplate?.subject || 'Message from ThinkRight';
    const emailBody = emailTemplate?.body || 'Default email body';
    const senderEmail = from_email || emailTemplate?.from_email || 'noreply@thinkright.com';
    const senderName = from_name || emailTemplate?.from_name || 'ThinkRight';

    // Send emails via Resend batch API
    const sent = [];
    const failed = [];

    for (const lead of leads) {
      try {
        // Personalize email body
        let personalizedBody = emailBody
          .replace(/{{firstName}}/g, lead.first_name || '')
          .replace(/{{lastName}}/g, lead.last_name || '')
          .replace(/{{fullName}}/g, `${lead.first_name || ''} ${lead.last_name || ''}`.trim());

        // Format with AI if available
        const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
        if (lovableApiKey) {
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
                  content: "Convert plain text to professional HTML email. Use inline styles. Return ONLY HTML.",
                },
                {
                  role: "user",
                  content: `To: ${lead.first_name}\nSubject: ${emailSubject}\n\n${personalizedBody}`,
                },
              ],
            }),
          });

          if (aiRes.ok) {
            const aiData = await aiRes.json();
            personalizedBody = aiData.choices?.[0]?.message?.content || personalizedBody;
          }
        }

        // Send via Resend
        const resendRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: `${senderName} <${senderEmail}>`,
            to: [lead.email],
            subject: emailSubject,
            html: personalizedBody,
          }),
        });

        if (resendRes.ok) {
          const resendData = await resendRes.json();
          sent.push({ 
            lead_id: lead.id, 
            email: lead.email, 
            message_id: resendData.id 
          });
        } else {
          const errorData = await resendRes.json();
          failed.push({ 
            lead_id: lead.id, 
            email: lead.email, 
            error: errorData.message 
          });
        }

        // Rate limit: 10 emails per second max (Resend limit)
        await new Promise(resolve => setTimeout(resolve, 100));

      } catch (error) {
        failed.push({ 
          lead_id: lead.id, 
          email: lead.email, 
          error: error.message 
        });
      }
    }

    // Update template sends count
    if (template_id && sent.length > 0) {
      await supabase
        .from('email_templates')
        .update({ 
          sends_count: (emailTemplate?.sends_count || 0) + sent.length,
          updated_at: new Date().toISOString()
        })
        .eq('id', template_id);
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        sent: sent.length,
        failed: failed.length,
        total: leads.length,
        details: { sent, failed },
        message: `Successfully sent ${sent.length} emails, ${failed.length} failed`
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in send-bulk-email:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
