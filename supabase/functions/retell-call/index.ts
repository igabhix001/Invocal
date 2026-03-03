import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const RETELL_API_KEY = Deno.env.get('RETELL_API_KEY');
    if (!RETELL_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'RETELL_API_KEY not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { phone_number, agent_id, metadata } = await req.json();

    // Ensure E.164 format: prepend +1 if missing country code
    let formattedPhone = phone_number?.replace(/\D/g, '') || '';
    if (formattedPhone && !formattedPhone.startsWith('+')) {
      if (!formattedPhone.startsWith('1') || formattedPhone.length === 10) {
        formattedPhone = '+1' + formattedPhone;
      } else {
        formattedPhone = '+' + formattedPhone;
      }
    }

    if (!formattedPhone) {
      return new Response(
        JSON.stringify({ error: 'phone_number is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get agent_id from: request body -> database settings -> env var
    let retellAgentId = agent_id;
    if (!retellAgentId) {
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseKey);

      const { data } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'retell_agent_id')
        .maybeSingle();

      retellAgentId = data?.value || Deno.env.get('RETELL_AGENT_ID');
    }

    const fromNumber = Deno.env.get('RETELL_FROM_NUMBER');

    if (!retellAgentId) {
      return new Response(
        JSON.stringify({ error: 'RETELL_AGENT_ID not configured. Set it in Admin > Settings.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create outbound phone call via Retell AI
    const createResponse = await fetch('https://api.retellai.com/v2/create-phone-call', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RETELL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from_number: fromNumber || undefined,
        to_number: formattedPhone,
        agent_id: retellAgentId,
        metadata: metadata || {},
      }),
    });

    const createData = await createResponse.json();

    if (!createResponse.ok) {
      return new Response(
        JSON.stringify({ error: 'Retell API error', details: createData }),
        { status: createResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const callId = createData.call_id;
    if (!callId) {
      return new Response(
        JSON.stringify({ success: true, call: createData }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Poll Retell for call completion (up to 5 minutes, checking every 5s)
    let callDetails = createData;
    const maxAttempts = 60;
    for (let i = 0; i < maxAttempts; i++) {
      await sleep(5000);

      try {
        const pollResponse = await fetch(`https://api.retellai.com/v2/get-call/${callId}`, {
          headers: { 'Authorization': `Bearer ${RETELL_API_KEY}` },
        });

        if (pollResponse.ok) {
          callDetails = await pollResponse.json();
          const status = callDetails.call_status || callDetails.status;
          if (status === 'ended' || status === 'error' || status === 'completed') {
            break;
          }
        }
      } catch (pollErr) {
        console.error('Poll error:', pollErr);
      }
    }

    // Extract transcript and recording from completed call
    const transcript = callDetails.transcript || callDetails.call_analysis?.transcript || '';
    const recordingUrl = callDetails.recording_url || '';
    const durationMs = callDetails.end_timestamp && callDetails.start_timestamp
      ? callDetails.end_timestamp - callDetails.start_timestamp
      : 0;
    const durationSeconds = Math.round(durationMs / 1000);

    return new Response(
      JSON.stringify({
        success: true,
        call: {
          ...callDetails,
          transcript,
          recording_url: recordingUrl,
          duration_seconds: durationSeconds,
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
