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
    console.log("Retell webhook received:", JSON.stringify(payload).slice(0, 500));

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
      const transcript = callData.transcript || callData.transcript_text || '';
      const recordingUrl = callData.recording_url || '';
      const durationMs = callData.end_timestamp && callData.start_timestamp
        ? callData.end_timestamp - callData.start_timestamp
        : 0;
      const durationSeconds = Math.round(durationMs / 1000) || callData.duration_seconds || (callData.duration_ms ? Math.round(callData.duration_ms / 1000) : 0);
      const callStatus = callData.call_status || callData.status || 'completed';
      const disconnectReason = callData.disconnection_reason || '';

      // AMD detection
      const answeredByMachine =
        callData.answering_machine_detected === true ||
        disconnectReason === 'voicemail_reached' ||
        disconnectReason === 'answering_machine_detected';

      // Auto-set disposition for voicemail
      const autoDisposition = answeredByMachine ? 'voicemail' : null;

      // Format transcript if it's an array of objects
      let transcriptText = transcript;
      if (Array.isArray(transcript)) {
        transcriptText = transcript
          .map((t: any) => `${t.role === 'agent' ? 'Agent' : 'User'}: ${t.content}`)
          .join('\n');
      }

      const leadId = callData.metadata?.lead_id;

      const updatePayload: Record<string, any> = {
        transcript: transcriptText,
        recording_url: recordingUrl,
        duration_seconds: durationSeconds,
        call_status: callStatus,
        answered_by_machine: answeredByMachine,
      };
      if (autoDisposition) {
        updatePayload.disposition = autoDisposition;
      }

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

      console.log(`Call ${retellCallId} ended: status=${callStatus}, duration=${durationSeconds}s, amd=${answeredByMachine}, reason=${disconnectReason}`);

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
