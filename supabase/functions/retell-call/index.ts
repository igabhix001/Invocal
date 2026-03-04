import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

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

    // Create outbound phone call via Retell AI — return immediately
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
        enable_voicemail_detection: true,
      }),
    });

    const createData = await createResponse.json();

    if (!createResponse.ok) {
      return new Response(
        JSON.stringify({ error: 'Retell API error', details: createData }),
        { status: createResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Track as active call if we have auth context
    if (createData.call_id) {
      const authHeader = req.headers.get('Authorization');
      if (authHeader) {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const sb = createClient(supabaseUrl, supabaseKey);
        
        // Extract user_id from JWT
        const anonSb = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!);
        const token = authHeader.replace('Bearer ', '');
        const { data: claims } = await anonSb.auth.getUser(token);
        const userId = claims?.user?.id;
        
        if (userId) {
          await sb.from('active_calls').insert({
            retell_call_id: createData.call_id,
            lead_id: metadata?.lead_id || null,
            agent_id: retellAgentId,
            phone_number: formattedPhone,
            user_id: userId,
          });
        }
      }
    }

    // Return immediately — no polling. The client can check call status separately.
    return new Response(
      JSON.stringify({ success: true, call: createData }),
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
