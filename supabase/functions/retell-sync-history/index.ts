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

    // Get the authenticated user from the JWT
    const authHeader = req.headers.get('authorization');
    let userId: string | null = null;
    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      const { data: { user } } = await supabase.auth.getUser(token);
      userId = user?.id || null;
    }

    if (!userId) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Resolve org_id from user's membership
    const { data: membership } = await supabase
      .from('organization_members')
      .select('org_id')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('joined_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    const orgId = membership?.org_id;
    if (!orgId) {
      return new Response(
        JSON.stringify({ error: 'No organization found for user' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch org-specific Retell API key (fall back to env var)
    const { data: org } = await supabase
      .from('organizations')
      .select('api_keys')
      .eq('id', orgId)
      .single();

    const orgApiKeys = org?.api_keys as Record<string, any> | null;
    const retellApiKey = orgApiKeys?.RETELL_API_KEY || Deno.env.get('RETELL_API_KEY');

    if (!retellApiKey) {
      return new Response(
        JSON.stringify({ error: 'RETELL_API_KEY not configured for this organization' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build a phone→lead lookup from existing leads scoped to this org
    const { data: leads } = await supabase
      .from('leads')
      .select('id, phone, direct_phone_2')
      .eq('org_id', orgId);

    const phoneToLeadId: Record<string, string> = {};
    for (const lead of leads || []) {
      if (lead.phone) {
        const normalized = lead.phone.replace(/\D/g, '');
        phoneToLeadId[normalized] = lead.id;
        // Also store with +1 prefix variants
        if (normalized.length === 10) phoneToLeadId['1' + normalized] = lead.id;
        if (normalized.length === 11 && normalized.startsWith('1')) phoneToLeadId[normalized.slice(1)] = lead.id;
      }
      if (lead.direct_phone_2) {
        const normalized2 = lead.direct_phone_2.replace(/\D/g, '');
        phoneToLeadId[normalized2] = lead.id;
        if (normalized2.length === 10) phoneToLeadId['1' + normalized2] = lead.id;
        if (normalized2.length === 11 && normalized2.startsWith('1')) phoneToLeadId[normalized2.slice(1)] = lead.id;
      }
    }

    function findLeadByPhone(fromNumber: string | null, toNumber: string | null): string | null {
      for (const phone of [fromNumber, toNumber]) {
        if (!phone) continue;
        const normalized = phone.replace(/\D/g, '');
        if (phoneToLeadId[normalized]) return phoneToLeadId[normalized];
        if (normalized.length === 11 && normalized.startsWith('1') && phoneToLeadId[normalized.slice(1)]) {
          return phoneToLeadId[normalized.slice(1)];
        }
        if (normalized.length === 10 && phoneToLeadId['1' + normalized]) {
          return phoneToLeadId['1' + normalized];
        }
      }
      return null;
    }

    // Paginate through all Retell calls
    let totalSynced = 0;
    let totalSkipped = 0;
    let totalNoLead = 0;
    let totalCreatedLeads = 0;
    let paginationKey: string | undefined = undefined;

    while (true) {
      const body: Record<string, any> = { limit: 1000 };
      if (paginationKey) body.pagination_key = paginationKey;

      const response = await fetch('https://api.retellai.com/v2/list-calls', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${retellApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Retell API error ${response.status}: ${errText}`);
      }

      const result = await response.json();
      const calls = result || [];

      if (!Array.isArray(calls) || calls.length === 0) break;

      // Process each call
      for (const call of calls) {
        const retellCallId = call.call_id;
        if (!retellCallId) continue;

        // Check if already exists
        const { data: existing } = await supabase
          .from('calls')
          .select('id')
          .eq('retell_call_id', retellCallId)
          .maybeSingle();

        if (existing) {
          totalSkipped++;
          
          // Still update lead status for existing calls if they're completed
          const leadId = findLeadByPhone(call.from_number, call.to_number);
          if (leadId && call.call_status === 'ended') {
            const durationMs = call.end_timestamp && call.start_timestamp
              ? call.end_timestamp - call.start_timestamp
              : 0;
            const durationSeconds = Math.round(durationMs / 1000)
              || (call.duration_ms ? Math.round(call.duration_ms / 1000) : 0);
            
            const disconnectReason = call.disconnection_reason || '';
            const answeredByMachine =
              call.answering_machine_detected === true ||
              disconnectReason === 'voicemail_reached' ||
              disconnectReason === 'answering_machine_detected';
            
            const leadUpdate: Record<string, any> = {
              status: answeredByMachine ? 'Voicemail' : 'Called',
              reached: answeredByMachine ? 'false' : (durationSeconds > 5 ? 'true' : 'false'),
            };

            if (!answeredByMachine && durationSeconds > 30) {
              leadUpdate.status = 'Contacted';
            }

            if (call.call_analysis?.custom_analysis_data?.booked === true ||
                call.call_analysis?.call_summary?.toLowerCase().includes('orientation booked') ||
                call.call_analysis?.call_summary?.toLowerCase().includes('appointment booked')) {
              leadUpdate.status = 'Booked';
            }

            await supabase.from('leads').update(leadUpdate).eq('id', leadId);
          }
          
          continue;
        }

        // Match to a lead or auto-create one
        let leadId = findLeadByPhone(call.from_number, call.to_number);
        if (!leadId) {
          // Pick the external phone number (the non-agent number)
          const externalPhone = call.direction === 'inbound' ? call.from_number : call.to_number;
          if (!externalPhone) {
            totalNoLead++;
            continue;
          }

          const { data: newLead, error: leadError } = await supabase
            .from('leads')
            .insert({
              user_id: userId,
              org_id: orgId,
              first_name: externalPhone,
              phone: externalPhone,
              source: 'retell_sync',
              status: 'Waiting',
            })
            .select('id')
            .single();

          if (leadError || !newLead) {
            console.error(`Failed to create lead for ${externalPhone}:`, leadError?.message);
            totalNoLead++;
            continue;
          }

          leadId = newLead.id;
          // Add to lookup for subsequent calls with same number
          const normalized = externalPhone.replace(/\D/g, '');
          phoneToLeadId[normalized] = leadId;
          if (normalized.length === 10) phoneToLeadId['1' + normalized] = leadId;
          if (normalized.length === 11 && normalized.startsWith('1')) phoneToLeadId[normalized.slice(1)] = leadId;
          totalCreatedLeads++;
        }

        // Parse transcript
        let transcriptText = call.transcript || '';
        if (Array.isArray(transcriptText)) {
          transcriptText = transcriptText
            .map((t: any) => `${t.role === 'agent' ? 'Agent' : 'User'}: ${t.content}`)
            .join('\n');
        }

        // Duration
        const durationMs = call.end_timestamp && call.start_timestamp
          ? call.end_timestamp - call.start_timestamp
          : 0;
        const durationSeconds = Math.round(durationMs / 1000)
          || (call.duration_ms ? Math.round(call.duration_ms / 1000) : 0);

        // Cost (Retell returns cost in cents, convert to dollars)
        const rawCost = call.call_cost?.combined_cost ?? null;
        const cost = rawCost != null ? rawCost / 100 : null;

        // Latency
        const e2eLatency = call.latency?.e2e_latency?.avg ?? call.e2e_latency ?? null;

        // Sentiment
        let sentimentScore: number | null = null;
        let userSentiment = call.user_sentiment ?? null;
        if (call.call_analysis?.user_sentiment) {
          const sentimentMap: Record<string, number> = {
            'Negative': 20, 'Somewhat Negative': 35, 'Neutral': 50,
            'Somewhat Positive': 65, 'Positive': 80, 'Very Positive': 95,
            'Unknown': 50,
          };
          sentimentScore = sentimentMap[call.call_analysis.user_sentiment] ?? 50;
          userSentiment = call.call_analysis.user_sentiment;
        }

        // Disconnection reason
        const disconnectReason = call.disconnection_reason || '';
        const callStatus = call.call_status || call.status || 'completed';

        // AMD
        const answeredByMachine =
          call.answering_machine_detected === true ||
          disconnectReason === 'voicemail_reached' ||
          disconnectReason === 'answering_machine_detected';

        // Direction
        const direction = call.direction || (call.call_type === 'inbound' ? 'inbound' : 'outbound');

        // Detected intent
        const detectedIntent = call.call_analysis?.custom_analysis_data?.intent || null;

        const callRecord = {
          retell_call_id: retellCallId,
          lead_id: leadId,
          org_id: orgId,
          direction,
          transcript: transcriptText,
          recording_url: call.recording_url || '',
          duration_seconds: durationSeconds,
          call_status: callStatus,
          answered_by_machine: answeredByMachine,
          channel_type: call.call_type || null,
          cost,
          end_reason: disconnectReason || null,
          from_number: call.from_number || null,
          to_number: call.to_number || null,
          e2e_latency_ms: e2eLatency,
          agent_id: call.agent_id || null,
          agent_name: call.agent_name || null,
          agent_version: call.agent_version ?? null,
          public_log_url: call.public_log_url || null,
          scrubbed_recording_url: call.scrubbed_recording_url || null,
          user_sentiment: userSentiment,
          batch_call_id: call.batch_call_id || null,
          call_successful: call.call_analysis?.call_successful ?? call.call_successful ?? null,
          sentiment_score: sentimentScore,
          detected_intent: detectedIntent,
          disposition: answeredByMachine ? 'voicemail' : null,
          session_outcome: call.call_analysis?.call_summary ? 'analyzed' : (callStatus === 'ended' ? 'completed' : callStatus),
          created_at: call.start_timestamp ? new Date(call.start_timestamp).toISOString() : new Date().toISOString(),
        };

        const { error: insertError } = await supabase
          .from('calls')
          .insert(callRecord);

        if (insertError) {
          console.error(`Failed to insert call ${retellCallId}:`, insertError.message);
        } else {
          totalSynced++;
          
          // Update lead status based on call outcome
          if (leadId && callStatus === 'ended') {
            const leadUpdate: Record<string, any> = {
              status: answeredByMachine ? 'Voicemail' : 'Called',
              reached: answeredByMachine ? 'false' : (durationSeconds > 5 ? 'true' : 'false'),
            };

            // If call was successful and long enough, mark as Contacted
            if (!answeredByMachine && durationSeconds > 30) {
              leadUpdate.status = 'Contacted';
            }

            // If booking was detected in call analysis
            if (call.call_analysis?.custom_analysis_data?.booked === true ||
                call.call_analysis?.call_summary?.toLowerCase().includes('orientation booked') ||
                call.call_analysis?.call_summary?.toLowerCase().includes('appointment booked')) {
              leadUpdate.status = 'Booked';
            }

            await supabase.from('leads').update(leadUpdate).eq('id', leadId);
          }
        }
      }

      // Check for next page
      if (result.pagination_key) {
        paginationKey = result.pagination_key;
      } else {
        break;
      }
    }

    console.log(`Sync complete: ${totalSynced} synced, ${totalSkipped} skipped (existing), ${totalCreatedLeads} leads created, ${totalNoLead} skipped (no phone)`);

    return new Response(
      JSON.stringify({
        success: true,
        synced: totalSynced,
        skipped: totalSkipped,
        createdLeads: totalCreatedLeads,
        noLead: totalNoLead,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Sync error:', message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
