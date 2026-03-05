import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID');
    const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN');
    const TWILIO_PHONE_NUMBER = Deno.env.get('TWILIO_PHONE_NUMBER');

    if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN) {
      return new Response(
        JSON.stringify({ error: 'Twilio credentials not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { phone_number, lead_id, from_number } = await req.json();

    if (!phone_number) {
      return new Response(
        JSON.stringify({ error: 'phone_number is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize phone number to E.164
    let normalized = phone_number.replace(/\D/g, '');
    if (normalized.length === 10) normalized = '1' + normalized;
    if (normalized.length < 10 || normalized.length > 15) {
      return new Response(
        JSON.stringify({ error: 'Invalid phone number format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    normalized = '+' + normalized;

    // Determine from number
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    let callerIdNumber = from_number;
    if (!callerIdNumber) {
      const { data: setting } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'twilio_from_number')
        .maybeSingle();
      callerIdNumber = setting?.value || TWILIO_PHONE_NUMBER;
    }

    if (!callerIdNumber) {
      return new Response(
        JSON.stringify({ error: 'No from phone number configured. Set twilio_from_number in Configuration.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build webhook URL for status callbacks
    const statusCallbackUrl = `${supabaseUrl}/functions/v1/twilio-webhook`;

    // Initiate call via Twilio REST API
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Calls.json`;
    const authHeader = 'Basic ' + btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);

    // TwiML: simple say + connect to ElevenLabs or play hold music
    // For now, use a simple greeting. In production, you'd connect to an AI agent via WebSocket.
    const twimlUrl = `${supabaseUrl}/functions/v1/twilio-twiml`;

    const formBody = new URLSearchParams({
      To: normalized,
      From: callerIdNumber,
      Url: twimlUrl,
      StatusCallback: statusCallbackUrl,
      StatusCallbackEvent: 'initiated ringing answered completed',
      StatusCallbackMethod: 'POST',
    });

    const twilioResponse = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody.toString(),
    });

    const twilioData = await twilioResponse.json();

    if (!twilioResponse.ok) {
      console.error('Twilio API error:', twilioData);
      return new Response(
        JSON.stringify({ error: 'Twilio API error', details: twilioData.message || twilioData }),
        { status: twilioResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user from auth header
    const authReqHeader = req.headers.get('Authorization');
    let userId: string | null = null;
    if (authReqHeader) {
      const token = authReqHeader.replace('Bearer ', '');
      const { data } = await supabase.auth.getUser(token);
      userId = data?.user?.id || null;
    }

    // Create active call record
    if (userId) {
      await supabase.from('active_calls').insert({
        user_id: userId,
        lead_id: lead_id || null,
        retell_call_id: twilioData.sid, // reuse field for Twilio call SID
        direction: 'outbound',
        phone_number: normalized,
        status: 'initiated',
        agent_id: 'twilio',
      });
    }

    // Create call record if lead_id provided
    if (lead_id && userId) {
      await supabase.from('calls').insert({
        lead_id,
        direction: 'outbound',
        from_number: callerIdNumber,
        to_number: normalized,
        call_status: 'initiated',
        retell_call_id: twilioData.sid,
        agent_name: 'Twilio',
        channel_type: 'pstn',
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        call_sid: twilioData.sid,
        status: twilioData.status,
        to: normalized,
        from: callerIdNumber,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Twilio call error:', message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
