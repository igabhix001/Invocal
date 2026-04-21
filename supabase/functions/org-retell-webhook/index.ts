import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyRetellSignature } from "../_shared/webhook-verify.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Per-Organization Retell Webhook
 * 
 * URL format: /org-retell-webhook/{org_id}
 * 
 * This webhook routes Retell call events to the correct organization's data,
 * ensuring proper multi-tenant data isolation.
 */
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Extract org_id from URL path
    const url = new URL(req.url);
    const pathParts = url.pathname.split('/').filter(Boolean);
    const orgId = pathParts[pathParts.length - 1];

    if (!orgId || orgId === 'org-retell-webhook') {
      return new Response(
        JSON.stringify({ error: 'Organization ID required in URL path' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify organization exists and fetch API keys for signature verification
    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .select('id, name, api_keys')
      .eq('id', orgId)
      .maybeSingle();

    if (orgError || !org) {
      console.error(`Invalid org_id: ${orgId}`);
      return new Response(
        JSON.stringify({ error: 'Invalid organization' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Read raw body for signature verification
    const rawBody = await req.text();

    // Verify Retell webhook signature if API key is configured
    const orgApiKeys = org.api_keys as Record<string, any> | null;
    const retellApiKey = orgApiKeys?.RETELL_API_KEY || Deno.env.get('RETELL_API_KEY');
    const retellSignature = req.headers.get('x-retell-signature') || '';

    if (retellApiKey && retellSignature) {
      const isValid = await verifyRetellSignature(rawBody, retellSignature, retellApiKey);
      if (!isValid) {
        console.error(`[Org: ${org.name}] Invalid Retell webhook signature`);
        return new Response(
          JSON.stringify({ error: 'Invalid webhook signature' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } else if (Deno.env.get('REQUIRE_WEBHOOK_SIGNATURE') === 'true') {
      // In strict mode, reject unsigned webhooks
      console.error(`[Org: ${org.name}] Missing webhook signature in strict mode`);
      return new Response(
        JSON.stringify({ error: 'Webhook signature required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const payload = JSON.parse(rawBody);
    console.log(`[Org: ${org.name}] Retell webhook received:`, JSON.stringify(payload).slice(0, 500));

    const event = payload.event;
    const callData = payload.call || payload.data || payload;
    const retellCallId = callData.call_id;

    if (!retellCallId) {
      return new Response(
        JSON.stringify({ error: 'No call_id in payload' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Detect direction
    const isInbound =
      callData.direction === 'inbound' ||
      callData.call_type === 'inbound_phone_call' ||
      (callData.metadata?.direction === 'inbound');

    const fromNumber = callData.from_number || callData.caller_number || '';
    const toNumber = callData.to_number || '';
    const agentId = callData.agent_id || '';

    // Get a user from this organization to assign calls
    const { data: orgMember } = await supabase
      .from('organization_members')
      .select('user_id')
      .eq('org_id', orgId)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    const assignedUserId = orgMember?.user_id || null;

    if (!assignedUserId) {
      console.error(`No active members in org ${orgId}`);
      return new Response(
        JSON.stringify({ error: 'No active members in organization' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Handle call_started event
    if (event === 'call_started') {
      let leadId: string | null = callData.metadata?.lead_id || null;

      // Try to find existing lead by phone within this org
      if (!leadId && (isInbound ? fromNumber : toNumber)) {
        const phone = isInbound ? fromNumber : toNumber;
        const cleanPhone = phone.replace(/\D/g, '');
        
        const { data: lead } = await supabase
          .from('leads')
          .select('id, user_id')
          .eq('org_id', orgId)
          .or(`phone.eq.${phone},phone.eq.+${cleanPhone},phone.eq.${cleanPhone}`)
          .limit(1)
          .maybeSingle();

        if (lead) {
          leadId = lead.id;
        }
      }

      // Auto-create lead for inbound calls from unknown numbers
      if (!leadId && isInbound && fromNumber) {
        const { data: newLead } = await supabase
          .from('leads')
          .insert({
            first_name: fromNumber,
            phone: fromNumber,
            source: 'inbound_call',
            status: 'New',
            user_id: assignedUserId,
            org_id: orgId,
          })
          .select('id')
          .single();

        if (newLead) {
          leadId = newLead.id;
          console.log(`[Org: ${org.name}] Auto-created lead ${leadId} for inbound caller ${fromNumber}`);
        }
      }

      // Track active call
      await supabase.from('active_calls').upsert({
        retell_call_id: retellCallId,
        lead_id: leadId,
        agent_id: agentId,
        phone_number: isInbound ? fromNumber : toNumber,
        user_id: assignedUserId,
        status: 'ringing',
        direction: isInbound ? 'inbound' : 'outbound',
        org_id: orgId,
      }, { onConflict: 'retell_call_id' });

      // Create call record
      if (leadId) {
        await supabase.from('calls').insert({
          lead_id: leadId,
          retell_call_id: retellCallId,
          direction: isInbound ? 'inbound' : 'outbound',
          call_status: 'ringing',
          transcript: '',
          recording_url: '',
          duration_seconds: 0,
          from_number: fromNumber,
          to_number: toNumber,
          agent_id: agentId,
          agent_name: callData.agent_name || null,
          org_id: orgId,
        });
      }

      console.log(`[Org: ${org.name}] Call started: ${retellCallId}, lead=${leadId}, inbound=${isInbound}`);

      return new Response(
        JSON.stringify({ success: true, event: 'call_started', org_id: orgId }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Handle call_ended / call_analyzed events
    const isTerminalEvent = event === 'call_ended' || event === 'call_analyzed';

    if (isTerminalEvent) {
      let transcriptText = callData.transcript || callData.transcript_text || '';
      if (Array.isArray(transcriptText)) {
        transcriptText = transcriptText
          .map((t: any) => `${t.role === 'agent' ? 'Agent' : 'User'}: ${t.content}`)
          .join('\n');
      }

      const durationMs = callData.end_timestamp && callData.start_timestamp
        ? callData.end_timestamp - callData.start_timestamp
        : 0;
      const durationSeconds = Math.round(durationMs / 1000)
        || callData.duration_seconds
        || (callData.duration_ms ? Math.round(callData.duration_ms / 1000) : 0);

      const callStatus = callData.call_status || callData.status || 'completed';
      const disconnectReason = callData.disconnection_reason || '';

      const answeredByMachine =
        callData.answering_machine_detected === true ||
        disconnectReason === 'voicemail_reached' ||
        disconnectReason === 'answering_machine_detected';

      const rawCost = callData.call_cost?.combined_cost ?? null;
      const cost = rawCost != null ? rawCost / 100 : null;
      const e2eLatency = callData.latency?.e2e_latency?.avg ?? callData.e2e_latency ?? null;
      const userSentiment = callData.user_sentiment ?? null;

      const updatePayload: Record<string, any> = {
        transcript: transcriptText,
        recording_url: callData.recording_url || '',
        duration_seconds: durationSeconds,
        call_status: callStatus,
        answered_by_machine: answeredByMachine,
        channel_type: callData.call_type || null,
        cost: cost,
        end_reason: disconnectReason || null,
        from_number: callData.from_number || null,
        to_number: callData.to_number || null,
        session_outcome: callData.call_analysis?.call_summary ? 'analyzed' : 'completed',
        e2e_latency_ms: e2eLatency,
        agent_id: callData.agent_id || null,
        agent_name: callData.agent_name || null,
        agent_version: callData.agent_version ?? null,
        public_log_url: callData.public_log_url || null,
        scrubbed_recording_url: callData.scrubbed_recording_url || null,
        user_sentiment: userSentiment,
        batch_call_id: callData.batch_call_id || null,
        call_successful: callData.call_analysis?.call_successful ?? null,
      };

      // Extract sentiment score
      if (callData.call_analysis?.user_sentiment) {
        const sentimentMap: Record<string, number> = {
          'Negative': 20, 'Somewhat Negative': 35, 'Neutral': 50,
          'Somewhat Positive': 65, 'Positive': 80, 'Very Positive': 95,
        };
        updatePayload.sentiment_score = sentimentMap[callData.call_analysis.user_sentiment] ?? 50;
        updatePayload.user_sentiment = callData.call_analysis.user_sentiment;
      }

      // Extract intent
      if (callData.call_analysis?.custom_analysis_data?.intent) {
        updatePayload.detected_intent = callData.call_analysis.custom_analysis_data.intent;
      }

      // Update existing call record
      const { data: existingCall } = await supabase
        .from('calls')
        .select('id, lead_id')
        .eq('retell_call_id', retellCallId)
        .eq('org_id', orgId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingCall) {
        await supabase
          .from('calls')
          .update(updatePayload)
          .eq('id', existingCall.id);

        // Update lead status
        if (existingCall.lead_id) {
          const leadUpdate: Record<string, any> = {
            status: answeredByMachine ? 'Voicemail' : (durationSeconds > 30 ? 'Contacted' : 'Called'),
            reached: answeredByMachine ? 'false' : (durationSeconds > 5 ? 'true' : 'false'),
          };

          await supabase.from('leads').update(leadUpdate).eq('id', existingCall.lead_id);
        }
      }

      // Remove from active calls
      await supabase
        .from('active_calls')
        .delete()
        .eq('retell_call_id', retellCallId);

      console.log(`[Org: ${org.name}] Call ended: ${retellCallId}, duration=${durationSeconds}s, status=${callStatus}`);

      return new Response(
        JSON.stringify({ success: true, event, org_id: orgId }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Handle other events (transcript_updated, etc.)
    return new Response(
      JSON.stringify({ success: true, event: event || 'unknown', org_id: orgId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error("Org webhook error:", message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
