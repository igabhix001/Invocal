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
    console.log("Retell webhook received:", JSON.stringify(payload).slice(0, 800));

    const event = payload.event;
    const callData = payload.call || payload.data || payload;

    const retellCallId = callData.call_id;
    if (!retellCallId) {
      return new Response(
        JSON.stringify({ error: 'No call_id in payload' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (event === 'call_started') {
      await supabase
        .from('active_calls')
        .update({ status: 'in-progress' })
        .eq('retell_call_id', retellCallId);

      return new Response(
        JSON.stringify({ success: true, event: 'call_started' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (event === 'call_ended' || event === 'call_analyzed') {
      // ─── Extract transcript ───
      let transcriptText = callData.transcript || callData.transcript_text || '';
      if (Array.isArray(transcriptText)) {
        transcriptText = transcriptText
          .map((t: any) => `${t.role === 'agent' ? 'Agent' : 'User'}: ${t.content}`)
          .join('\n');
      }

      // ─── Duration ───
      const durationMs = callData.end_timestamp && callData.start_timestamp
        ? callData.end_timestamp - callData.start_timestamp
        : 0;
      const durationSeconds = Math.round(durationMs / 1000)
        || callData.duration_seconds
        || (callData.duration_ms ? Math.round(callData.duration_ms / 1000) : 0);

      // ─── Status & disconnect reason ───
      const callStatus = callData.call_status || callData.status || 'completed';
      const disconnectReason = callData.disconnection_reason || '';

      // ─── AMD detection ───
      const answeredByMachine =
        callData.answering_machine_detected === true ||
        disconnectReason === 'voicemail_reached' ||
        disconnectReason === 'answering_machine_detected';
      const autoDisposition = answeredByMachine ? 'voicemail' : null;

      // ─── Cost ───
      const cost = callData.call_cost?.combined_cost ?? null;

      // ─── Latency ───
      const e2eLatency = callData.latency?.e2e_latency?.avg
        ?? callData.e2e_latency
        ?? null;

      // ─── User sentiment ───
      const userSentiment = callData.user_sentiment ?? null;

      // ─── Build update payload with all Retell fields ───
      const leadId = callData.metadata?.lead_id;

      const updatePayload: Record<string, any> = {
        transcript: transcriptText,
        recording_url: callData.recording_url || '',
        duration_seconds: durationSeconds,
        call_status: callStatus,
        answered_by_machine: answeredByMachine,
        // New Retell fields
        channel_type: callData.call_type || null,
        cost: cost,
        end_reason: disconnectReason || null,
        from_number: callData.from_number || null,
        to_number: callData.to_number || null,
        session_outcome: callData.call_analysis?.call_summary ? 'analyzed' : (callStatus === 'ended' ? 'completed' : callStatus),
        e2e_latency_ms: e2eLatency,
        agent_id: callData.agent_id || null,
        agent_name: callData.agent_name || null,
        agent_version: callData.agent_version ?? null,
        public_log_url: callData.public_log_url || null,
        scrubbed_recording_url: callData.scrubbed_recording_url || null,
        user_sentiment: userSentiment,
        batch_call_id: callData.batch_call_id || null,
        call_successful: callData.call_analysis?.call_successful ?? callData.call_successful ?? null,
      };

      // Sentiment score from call_analysis
      if (callData.call_analysis?.user_sentiment) {
        const sentimentMap: Record<string, number> = {
          'Negative': 20, 'Somewhat Negative': 35, 'Neutral': 50,
          'Somewhat Positive': 65, 'Positive': 80, 'Very Positive': 95,
          'Unknown': 50,
        };
        updatePayload.sentiment_score = sentimentMap[callData.call_analysis.user_sentiment] ?? 50;
        updatePayload.user_sentiment = callData.call_analysis.user_sentiment;
      }

      // Detected intent from call_analysis
      if (callData.call_analysis?.custom_analysis_data?.intent) {
        updatePayload.detected_intent = callData.call_analysis.custom_analysis_data.intent;
      }

      if (autoDisposition) {
        updatePayload.disposition = autoDisposition;
      }

      // ─── Find and update the call record ───
      const { data: existingCall } = await supabase
        .from('calls')
        .select('id')
        .eq('retell_call_id', retellCallId)
        .maybeSingle();

      if (existingCall) {
        await supabase
          .from('calls')
          .update(updatePayload)
          .eq('id', existingCall.id);
      } else if (leadId) {
        const { data: recentCall } = await supabase
          .from('calls')
          .select('id')
          .eq('lead_id', leadId)
          .is('retell_call_id', null)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (recentCall) {
          await supabase
            .from('calls')
            .update({ retell_call_id: retellCallId, ...updatePayload })
            .eq('id', recentCall.id);
        }
      }

      // Remove from active_calls
      await supabase
        .from('active_calls')
        .delete()
        .eq('retell_call_id', retellCallId);

      // If AMD detected, update lead status
      if (answeredByMachine && leadId) {
        await supabase
          .from('leads')
          .update({ status: 'Voicemail' })
          .eq('id', leadId);
      }

      console.log(`Call ${retellCallId} ended: status=${callStatus}, duration=${durationSeconds}s, cost=${cost}, amd=${answeredByMachine}, reason=${disconnectReason}, sentiment=${userSentiment}`);

      return new Response(
        JSON.stringify({ success: true, event }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, event: event || 'unknown' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error("Webhook error:", message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});