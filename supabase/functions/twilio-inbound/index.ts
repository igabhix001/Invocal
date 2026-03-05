import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

/**
 * Twilio Inbound Call Handler
 * 
 * When someone calls your Twilio number, Twilio POSTs here.
 * We:
 * 1. Look up the caller in leads (or auto-create)
 * 2. Create an active_calls record (direction: inbound, status: ringing)
 * 3. Create a calls record for history
 * 4. Return TwiML that connects the caller to our media stream bridge (ElevenLabs AI)
 */
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const formData = await req.formData();
    const callSid = formData.get('CallSid') as string;
    const from = formData.get('From') as string;
    const to = formData.get('To') as string;
    const callStatus = formData.get('CallStatus') as string;

    console.log(`Twilio inbound: CallSid=${callSid}, From=${from}, To=${to}, Status=${callStatus}`);

    if (!callSid) {
      return new Response('<Response><Say>System error.</Say></Response>', {
        headers: { 'Content-Type': 'text/xml' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // --- Find or create lead ---
    let leadId: string | null = null;
    let userId: string | null = null;

    if (from) {
      const cleanPhone = from.replace(/\D/g, '');
      const { data: lead } = await supabase
        .from('leads')
        .select('id, user_id')
        .or(`phone.eq.${from},phone.eq.+${cleanPhone},phone.eq.${cleanPhone}`)
        .limit(1)
        .maybeSingle();

      if (lead) {
        leadId = lead.id;
        userId = lead.user_id;
      }
    }

    // Fallback: get first admin user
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
      return new Response('<Response><Say>No agents available.</Say></Response>', {
        headers: { 'Content-Type': 'text/xml' },
      });
    }

    // Auto-create lead for unknown callers
    if (!leadId && from) {
      const { data: newLead, error: leadError } = await supabase
        .from('leads')
        .insert({
          first_name: from,
          phone: from,
          source: 'inbound_call',
          status: 'New',
          user_id: userId,
        })
        .select('id')
        .single();

      if (!leadError && newLead) {
        leadId = newLead.id;
        console.log(`Auto-created lead ${leadId} for inbound caller ${from}`);
      } else {
        console.error("Failed to auto-create lead:", leadError?.message);
      }
    }

    // --- Create active_calls record ---
    await supabase.from('active_calls').upsert({
      retell_call_id: callSid,
      lead_id: leadId,
      phone_number: from,
      user_id: userId,
      status: 'ringing',
      direction: 'inbound',
    }, { onConflict: 'retell_call_id' });

    // --- Create calls record ---
    if (leadId) {
      await supabase.from('calls').insert({
        lead_id: leadId,
        retell_call_id: callSid,
        direction: 'inbound',
        call_status: 'ringing',
        transcript: '',
        recording_url: '',
        duration_seconds: 0,
        from_number: from,
        to_number: to,
      });
    }

    // --- Return TwiML to connect to media stream bridge ---
    const wsUrl = supabaseUrl.replace('https://', 'wss://') + '/functions/v1/twilio-media-stream';

    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <Stream url="${wsUrl}" />
  </Connect>
</Response>`;

    console.log(`Inbound call ${callSid} connected to media stream bridge`);

    return new Response(twiml, {
      headers: { 'Content-Type': 'text/xml' },
    });
  } catch (error) {
    console.error('Twilio inbound error:', error);
    return new Response('<Response><Say>An error occurred.</Say></Response>', {
      headers: { 'Content-Type': 'text/xml' },
    });
  }
});
