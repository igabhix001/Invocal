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
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const payload = await req.json();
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

    // Resolve org_id for multi-tenancy
    let resolvedOrgId: string | null = callData.metadata?.org_id || null;
    if (!resolvedOrgId) {
      const { data: activeCall } = await supabase
        .from('active_calls')
        .select('org_id')
        .eq('retell_call_id', retellCallId)
        .maybeSingle();
      resolvedOrgId = activeCall?.org_id || null;
    }
    if (!resolvedOrgId) {
      const { data: firstOrg } = await supabase
        .from('organizations')
        .select('id')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      resolvedOrgId = firstOrg?.id || null;
    }

    // Try to find a lead matching the caller's phone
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

    // If no lead found, get a default user (first admin)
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

    // Auto-create lead for unknown callers
    if (!leadId && fromNumber) {
      const { data: newLead, error: leadError } = await supabase
        .from('leads')
        .insert({
          first_name: fromNumber,
          phone: fromNumber,
          source: 'inbound_call',
          status: 'New',
          user_id: userId,
          org_id: resolvedOrgId,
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
      // Track active inbound call — explicitly set direction: 'inbound'
      await supabase.from('active_calls').upsert({
        retell_call_id: retellCallId,
        lead_id: leadId,
        agent_id: agentId,
        phone_number: fromNumber,
        user_id: userId,
        org_id: resolvedOrgId,
        status: 'ringing',
        direction: 'inbound',
      }, { onConflict: 'retell_call_id' });

      // Always create inbound call record
      if (leadId) {
        await supabase.from('calls').insert({
          lead_id: leadId,
          retell_call_id: retellCallId,
          org_id: resolvedOrgId,
          direction: 'inbound',
          call_status: 'ringing',
          transcript: '',
          recording_url: '',
          duration_seconds: 0,
          from_number: fromNumber,
          to_number: toNumber,
          agent_id: agentId,
        });
      }
    }

    // For call_ended/call_analyzed, the main retell-webhook handles it
    return new Response(
      JSON.stringify({ success: true, event: event || 'inbound_received' }),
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
