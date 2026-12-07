import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Constant-time string comparison — prevents timing side-channel attacks
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // ─── Signature Verification ───
  // Retell signs each webhook with HMAC-SHA256 using your signing key.
  // Set RETELL_WEBHOOK_SECRET in your Supabase project secrets.
  let bodyText: string | null = null;
  const webhookSecret = Deno.env.get('RETELL_WEBHOOK_SECRET');
  if (webhookSecret) {
    const signature = req.headers.get('x-retell-signature') || '';
    if (!signature) {
      return new Response(JSON.stringify({ error: 'Missing webhook signature' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const rawBody = await req.arrayBuffer();
    const key = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(webhookSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const mac = await crypto.subtle.sign('HMAC', key, rawBody);
    const expected = Array.from(new Uint8Array(mac)).map(b => b.toString(16).padStart(2, '0')).join('');
    if (!timingSafeEqual(expected, signature)) {
      console.warn('Inbound webhook signature mismatch');
      return new Response(JSON.stringify({ error: 'Invalid signature' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    bodyText = new TextDecoder().decode(rawBody);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const payload = bodyText ? JSON.parse(bodyText) : await req.json();
    console.log("Inbound webhook received:", JSON.stringify(payload).slice(0, 500));

    const event = payload.event;
    const callData = payload.call || payload.data || payload;
    const retellCallId = callData.call_id;
    const fromNumber = callData.from_number || callData.caller_number || '';
    const toNumber = callData.to_number || '';
    const agentId = callData.agent_id || '';

    if (!retellCallId) {
      return new Response(
        JSON.stringify({ error: 'No call_id in payload' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Try to find a lead matching the caller's phone (exact + normalized variants)
    let leadId: string | null = null;
    let userId: string | null = null;

    if (fromNumber) {
      const cleanPhone = fromNumber.replace(/\D/g, '');
      const { data: lead } = await supabase
        .from('leads')
        .select('id, user_id')
        .or(`phone.eq.${fromNumber},phone.eq.+${cleanPhone},phone.eq.${cleanPhone}`)
        .limit(1)
        .maybeSingle();

      if (lead) {
        leadId = lead.id;
        userId = lead.user_id;
      }
    }

    // Fallback: assign to first admin in the system
    if (!userId) {
      const { data: adminRole } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'admin')
        .limit(1)
        .maybeSingle();
      userId = adminRole?.user_id || null;
    }

    if (!userId) {
      console.error("No user found to assign inbound call");
      return new Response(
        JSON.stringify({ error: 'No user found for inbound call assignment' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Auto-create lead for unknown callers so all calls are tracked
    if (!leadId && fromNumber) {
      // Strip leading + for a human-friendly display name
      const displayPhone = fromNumber.startsWith('+') ? fromNumber.slice(1) : fromNumber;
      const { data: newLead, error: leadError } = await supabase
        .from('leads')
        .insert({
          first_name: 'Inbound Caller',
          last_name: displayPhone,
          phone: fromNumber,
          source: 'inbound_call',
          status: 'New',
          user_id: userId,
        })
        .select('id')
        .single();

      if (!leadError && newLead) {
        leadId = newLead.id;
        console.log(`Auto-created lead ${leadId} for inbound caller ${fromNumber}`);
      } else {
        console.error("Failed to auto-create lead:", leadError?.message);
      }
    }

    if (event === 'call_started' || !event) {
      // Track as active inbound call with direction='inbound'
      await supabase.from('active_calls').upsert({
        retell_call_id: retellCallId,
        lead_id: leadId,
        agent_id: agentId,
        phone_number: fromNumber,
        user_id: userId,
        status: 'ringing',
        direction: 'inbound',
      }, { onConflict: 'retell_call_id' });

      // Create call record so inbound is visible in history immediately
      if (leadId) {
        // Use upsert to handle duplicate call_started events from Retell
        await supabase.from('calls').upsert({
          lead_id: leadId,
          retell_call_id: retellCallId,
          direction: 'inbound',
          call_status: 'ringing',
          transcript: '',
          recording_url: '',
          duration_seconds: 0,
          from_number: fromNumber,
          to_number: toNumber,
          agent_id: agentId,
        }, { onConflict: 'retell_call_id', ignoreDuplicates: true });
      }
    }

    // For call_ended/call_analyzed events, the main retell-webhook handles the full update
    return new Response(
      JSON.stringify({ success: true, event: event || 'inbound_received', lead_id: leadId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error("Inbound webhook error:", message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
