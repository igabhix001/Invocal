import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

/* ─── Retry helper with exponential backoff ─── */
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries = 3,
  baseDelayMs = 1500,
): Promise<Response> {
  let lastResponse: Response | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    lastResponse = await fetch(url, options);
    if (lastResponse.status !== 429) return lastResponse;

    // On 429, consume body to prevent leak, then wait
    await lastResponse.text();

    if (attempt < maxRetries) {
      const delay = baseDelayMs * Math.pow(2, attempt) + Math.random() * 500;
      console.log(`Retell 429 – retry ${attempt + 1}/${maxRetries} after ${Math.round(delay)}ms`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  // Return the last 429 response so caller can handle it
  return lastResponse!;
}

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

    // Create outbound phone call via Retell AI — with retry on 429
    const createResponse = await fetchWithRetry(
      'https://api.retellai.com/v2/create-phone-call',
      {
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
      },
      3,    // max retries
      1500, // base delay ms
    );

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

    // Return immediately — no polling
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
