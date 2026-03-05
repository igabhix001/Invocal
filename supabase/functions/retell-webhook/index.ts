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

    // ─── Detect direction ───
    const isInbound =
      callData.direction === 'inbound' ||
      callData.call_type === 'inbound_phone_call' ||
      (callData.metadata?.direction === 'inbound');

    if (event === 'call_started') {
      // Check if an active_call record already exists
      const { data: existingActive } = await supabase
        .from('active_calls')
        .select('id')
        .eq('retell_call_id', retellCallId)
        .maybeSingle();

      if (existingActive) {
        await supabase
          .from('active_calls')
          .update({ status: 'in-progress' })
          .eq('retell_call_id', retellCallId);
      } else if (isInbound) {
        console.log(`Inbound call_started with no active_call record, creating for ${retellCallId}`);
        const fromNumber = callData.from_number || callData.caller_number || '';
        const toNumber = callData.to_number || '';
        const agentId = callData.agent_id || '';

        // Find matching lead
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

        // ─── Ring Group Routing ───
        // Find an available agent from ring groups if no userId yet
        if (!userId) {
          userId = await findAvailableAgent(supabase);
        }

        // Fallback to admin user
        if (!userId) {
          const { data: adminRole } = await supabase
            .from('user_roles')
            .select('user_id')
            .eq('role', 'admin')
            .limit(1)
            .maybeSingle();
          userId = adminRole?.user_id || null;
        }

        if (userId) {
          // Auto-create lead for unknown callers
          if (!leadId && fromNumber) {
            const { data: newLead } = await supabase
              .from('leads')
              .insert({
                first_name: fromNumber,
                phone: fromNumber,
                source: 'inbound_call',
                status: 'New',
                user_id: userId,
              })
              .select('id')
              .single();
            if (newLead) {
              leadId = newLead.id;
              console.log(`Auto-created lead ${leadId} for inbound caller ${fromNumber}`);
            }
          }

          // Insert active_call with ringing status
          await supabase.from('active_calls').upsert({
            retell_call_id: retellCallId,
            lead_id: leadId,
            agent_id: agentId,
            phone_number: fromNumber,
            user_id: userId,
            status: 'ringing',
            direction: 'inbound',
          }, { onConflict: 'retell_call_id' });

          // Create call record
          if (leadId) {
            const { data: existingCall } = await supabase
              .from('calls')
              .select('id')
              .eq('retell_call_id', retellCallId)
              .maybeSingle();

            if (!existingCall) {
              await supabase.from('calls').insert({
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
                agent_name: callData.agent_name || null,
              });
            }
          }

          console.log(`Inbound call ${retellCallId} tracked: lead=${leadId}, user=${userId}`);
        }
      } else {
        await supabase
          .from('active_calls')
          .update({ status: 'in-progress' })
          .eq('retell_call_id', retellCallId);
      }

      return new Response(
        JSON.stringify({ success: true, event: 'call_started', inbound: isInbound }),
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
      const autoDisposition = answeredByMachine ? 'voicemail' : null;

      const cost = callData.call_cost?.combined_cost ?? null;
      const e2eLatency = callData.latency?.e2e_latency?.avg ?? callData.e2e_latency ?? null;
      const userSentiment = callData.user_sentiment ?? null;

      const leadId = callData.metadata?.lead_id;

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

      if (isInbound) {
        updatePayload.direction = 'inbound';
      }

      if (callData.call_analysis?.user_sentiment) {
        const sentimentMap: Record<string, number> = {
          'Negative': 20, 'Somewhat Negative': 35, 'Neutral': 50,
          'Somewhat Positive': 65, 'Positive': 80, 'Very Positive': 95,
          'Unknown': 50,
        };
        updatePayload.sentiment_score = sentimentMap[callData.call_analysis.user_sentiment] ?? 50;
        updatePayload.user_sentiment = callData.call_analysis.user_sentiment;
      }

      if (callData.call_analysis?.custom_analysis_data?.intent) {
        updatePayload.detected_intent = callData.call_analysis.custom_analysis_data.intent;
      }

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
      } else if (isInbound) {
        const fromNumber = callData.from_number || '';
        let inboundLeadId = leadId;
        let inboundUserId: string | null = null;

        if (!inboundLeadId && fromNumber) {
          const cleanPhone = fromNumber.replace(/\D/g, '');
          const { data: lead } = await supabase
            .from('leads')
            .select('id, user_id')
            .or(`phone.eq.${fromNumber},phone.eq.+${cleanPhone},phone.eq.${cleanPhone}`)
            .limit(1)
            .maybeSingle();
          if (lead) {
            inboundLeadId = lead.id;
            inboundUserId = lead.user_id;
          }
        }

        if (!inboundUserId) {
          const { data: adminRole } = await supabase
            .from('user_roles')
            .select('user_id')
            .eq('role', 'admin')
            .limit(1)
            .maybeSingle();
          inboundUserId = adminRole?.user_id || null;
        }

        if (!inboundLeadId && fromNumber && inboundUserId) {
          const { data: newLead } = await supabase
            .from('leads')
            .insert({
              first_name: fromNumber,
              phone: fromNumber,
              source: 'inbound_call',
              status: 'New',
              user_id: inboundUserId,
            })
            .select('id')
            .single();
          if (newLead) inboundLeadId = newLead.id;
        }

        if (inboundLeadId) {
          await supabase.from('calls').insert({
            lead_id: inboundLeadId,
            retell_call_id: retellCallId,
            ...updatePayload,
            direction: 'inbound',
          });
          console.log(`Created inbound call record for ${retellCallId} at call_ended`);
        }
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

      console.log(`Call ${retellCallId} ended: status=${callStatus}, duration=${durationSeconds}s, cost=${cost}, amd=${answeredByMachine}, reason=${disconnectReason}, sentiment=${userSentiment}, inbound=${isInbound}`);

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

// ─── Ring Group Routing Helper ───
// Finds an available agent from active ring groups based on strategy
async function findAvailableAgent(supabase: any): Promise<string | null> {
  try {
    // Get all active ring groups
    const { data: groups } = await supabase
      .from('ring_groups')
      .select('id, strategy')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (!groups || groups.length === 0) return null;

    for (const group of groups) {
      // Get members of this group
      const { data: members } = await supabase
        .from('ring_group_members')
        .select('member_user_id, priority')
        .eq('ring_group_id', group.id)
        .order('priority', { ascending: true });

      if (!members || members.length === 0) continue;

      const memberIds = members.map((m: any) => m.member_user_id);

      // Get online/available agents from agent_status
      const { data: statuses } = await supabase
        .from('agent_status')
        .select('user_id, status')
        .in('user_id', memberIds)
        .eq('status', 'online');

      const onlineIds = (statuses || []).map((s: any) => s.user_id);
      if (onlineIds.length === 0) continue;

      // Check who is NOT currently on a call
      const { data: activeCalls } = await supabase
        .from('active_calls')
        .select('user_id')
        .in('user_id', onlineIds)
        .eq('status', 'in-progress');

      const busyIds = new Set((activeCalls || []).map((c: any) => c.user_id));
      const availableIds = onlineIds.filter((id: string) => !busyIds.has(id));

      if (availableIds.length === 0) continue;

      // Apply strategy
      if (group.strategy === 'sequential' || group.strategy === 'round_robin') {
        // Pick the first available by priority order
        const sortedMembers = members.filter((m: any) => availableIds.includes(m.member_user_id));
        if (sortedMembers.length > 0) return sortedMembers[0].member_user_id;
      }

      // Default: simultaneous — return first available
      return availableIds[0];
    }

    return null;
  } catch (err) {
    console.error("Ring group routing error:", err);
    return null;
  }
}
