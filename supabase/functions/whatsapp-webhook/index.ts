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

    const formData = await req.formData();
    const from = formData.get('From') as string; // Sender's WhatsApp number
    const body = formData.get('Body') as string; // Message text
    const profileName = formData.get('ProfileName') as string; // Sender's WhatsApp profile name

    console.log('WhatsApp message received:', { from, body, profileName });

    if (!from || !body) {
      return new Response('Missing required fields', { status: 400 });
    }

    // Clean phone number (remove whatsapp: prefix)
    const cleanPhone = from.replace('whatsapp:', '');

    // Find or create lead
    let leadId = null;
    const { data: existingLead } = await supabase
      .from('leads')
      .select('id, first_name, last_name')
      .eq('phone', cleanPhone)
      .maybeSingle();

    if (existingLead) {
      leadId = existingLead.id;
    } else {
      // Create new lead
      const { data: newLead } = await supabase
        .from('leads')
        .insert({
          first_name: profileName || cleanPhone,
          phone: cleanPhone,
          source: 'whatsapp',
          status: 'New',
        })
        .select('id')
        .single();
      
      leadId = newLead?.id;
    }

    // Get chatbot agent configuration
    const { data: agentConfig } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'chatbot_agent_id')
      .maybeSingle();

    const chatbotAgentId = agentConfig?.value || Deno.env.get('RETELL_CHATBOT_AGENT_ID');

    if (!chatbotAgentId) {
      console.error('No chatbot agent ID configured');
      return new Response('Chatbot not configured', { status: 500 });
    }

    // Call Retell AI Chat API to get response
    const retellApiKey = Deno.env.get('RETELL_API_KEY');
    if (!retellApiKey) {
      console.error('RETELL_API_KEY not configured');
      return new Response('Retell API not configured', { status: 500 });
    }

    // Create or continue chat session
    // For simplicity, we'll use the phone number as session ID
    const sessionId = `whatsapp_${cleanPhone.replace(/\D/g, '')}`;

    const retellResponse = await fetch('https://api.retellai.com/v1/chat', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${retellApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        agent_id: chatbotAgentId,
        session_id: sessionId,
        message: body,
        context: {
          phone: cleanPhone,
          lead_id: leadId,
          channel: 'whatsapp',
          profile_name: profileName,
        },
      }),
    });

    if (!retellResponse.ok) {
      const errorData = await retellResponse.json();
      console.error('Retell API error:', errorData);
      throw new Error('Failed to get AI response');
    }

    const retellData = await retellResponse.json();
    const aiReply = retellData.response || "Sorry, I couldn't process that message. Please try again.";

    // Log the conversation in SMS messages table
    await supabase.from('sms_messages').insert([
      {
        lead_id: leadId,
        phone: cleanPhone,
        message: body,
        direction: 'inbound',
        status: 'received',
        provider: 'whatsapp',
      },
      {
        lead_id: leadId,
        phone: cleanPhone,
        message: aiReply,
        direction: 'outbound',
        status: 'sent',
        provider: 'whatsapp',
      },
    ]);

    // Send response via Twilio WhatsApp
    const twilioAccountSid = Deno.env.get('TWILIO_ACCOUNT_SID');
    const twilioAuthToken = Deno.env.get('TWILIO_AUTH_TOKEN');
    const twilioWhatsAppNumber = Deno.env.get('TWILIO_WHATSAPP_NUMBER'); // e.g., whatsapp:+14155238886

    if (!twilioAccountSid || !twilioAuthToken || !twilioWhatsAppNumber) {
      console.error('Twilio credentials not configured');
      return new Response('Twilio not configured', { status: 500 });
    }

    const twilioResponse = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          'Authorization': 'Basic ' + btoa(`${twilioAccountSid}:${twilioAuthToken}`),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          From: twilioWhatsAppNumber,
          To: from, // Keep original format with whatsapp: prefix
          Body: aiReply,
        }),
      }
    );

    if (!twilioResponse.ok) {
      const errorData = await twilioResponse.json();
      console.error('Twilio error:', errorData);
      throw new Error('Failed to send WhatsApp message');
    }

    console.log('WhatsApp response sent successfully');

    return new Response('OK', {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });

  } catch (error) {
    console.error('Error in whatsapp-webhook:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
