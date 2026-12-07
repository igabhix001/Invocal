import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Constant-time string comparison to prevent timing side-channel attacks
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // ─── Signature Verification ───
  // Retell signs each webhook with HMAC-SHA256 using your signing key.
  // Set RETELL_WEBHOOK_SECRET in your Supabase project secrets.
  const webhookSecret = Deno.env.get('RETELL_WEBHOOK_SECRET');
  if (webhookSecret) {
    const signature = req.headers.get('x-retell-signature') || '';
    if (!signature) {
      return new Response(JSON.stringify({ error: 'Missing webhook signature' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    // We need the raw body bytes to verify the signature
    const rawBody = await req.arrayBuffer();
    const key = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(webhookSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const mac = await crypto.subtle.sign('HMAC', key, rawBody);
    const expected = Array.from(new Uint8Array(mac)).map(b => b.toString(16).padStart(2, '0')).join('');
    // Constant-time comparison to prevent timing attacks
    if (expected.length !== signature.length || !timingSafeEqual(expected, signature)) {
      console.warn('Retell webhook signature mismatch');
      return new Response(JSON.stringify({ error: 'Invalid signature' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    // Re-parse body from the already-consumed ArrayBuffer
    const bodyText = new TextDecoder().decode(rawBody);
    (req as any)._verifiedBody = bodyText;
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Use pre-verified body if available, otherwise parse normally
    const payload = (req as any)._verifiedBody
      ? JSON.parse((req as any)._verifiedBody)
      : await req.json();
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

        if (!userId) {
          userId = await findAvailableAgent(supabase);
        }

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

          await supabase.from('active_calls').upsert({
            retell_call_id: retellCallId,
            lead_id: leadId,
            agent_id: agentId,
            phone_number: fromNumber,
            user_id: userId,
            status: 'ringing',
            direction: 'inbound',
          }, { onConflict: 'retell_call_id' });

          if (leadId) {
            const { data: existingCall } = await supabase
              .from('calls')
              .select('id')
              .eq('retell_call_id', retellCallId)
              .order('created_at', { ascending: false })
              .limit(1)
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

    const isTerminalEvent = event === 'call_ended' || event === 'call_analyzed';
    const isProgressEvent = event === 'transcript_updated';

    if (isTerminalEvent || isProgressEvent) {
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

      const callStatus = callData.call_status || callData.status || (isProgressEvent ? 'ongoing' : 'completed');
      const disconnectReason = callData.disconnection_reason || '';

      const answeredByMachine =
        callData.answering_machine_detected === true ||
        disconnectReason === 'voicemail_reached' ||
        disconnectReason === 'answering_machine_detected';
      const autoDisposition = answeredByMachine ? 'voicemail' : null;

      const rawCost = callData.call_cost?.combined_cost ?? null;
      const cost = rawCost != null ? rawCost / 100 : null;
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

      // ─── AI Auto-Summary ───
      // Generate AI summary from transcript if available
      if (transcriptText && transcriptText.length > 50) {
        try {
          const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
          if (LOVABLE_API_KEY) {
            const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${LOVABLE_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "google/gemini-2.5-flash-lite",
                messages: [
                  { role: "system", content: "You are a call center analyst. Summarize call transcripts into 2-3 concise sentences capturing the key outcome, customer sentiment, and next steps. Be specific and actionable." },
                  { role: "user", content: `Summarize this call:\n\n${transcriptText.slice(0, 4000)}` },
                ],
              }),
            });

            if (aiRes.ok) {
              const aiData = await aiRes.json();
              const summary = aiData.choices?.[0]?.message?.content || '';
              if (summary && leadId) {
                await supabase.from('leads').update({ ai_summary: summary }).eq('id', leadId);
                console.log(`AI summary generated for lead ${leadId}`);
              }
            } else {
              console.warn("AI summary generation failed:", aiRes.status);
            }
          }
        } catch (aiErr) {
          console.warn("AI summary error (non-fatal):", aiErr);
        }
      }

      const { data: existingCall } = await supabase
        .from('calls')
        .select('id')
        .eq('retell_call_id', retellCallId)
        .order('created_at', { ascending: false })
        .limit(1)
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
      } else {
        // Outbound call with no existing record — resolve lead by phone or metadata
        let outboundLeadId = leadId;
        let outboundUserId: string | null = null;
        const toNumber = callData.to_number || '';

        // Try to find lead from active_calls record first
        if (!outboundLeadId) {
          const { data: activeCall } = await supabase
            .from('active_calls')
            .select('lead_id, user_id')
            .eq('retell_call_id', retellCallId)
            .maybeSingle();
          if (activeCall) {
            outboundLeadId = activeCall.lead_id;
            outboundUserId = activeCall.user_id;
          }
        }

        // Try to find lead by phone number
        if (!outboundLeadId && toNumber) {
          const cleanPhone = toNumber.replace(/\D/g, '');
          const { data: lead } = await supabase
            .from('leads')
            .select('id, user_id')
            .or(`phone.eq.${toNumber},phone.eq.+${cleanPhone},phone.eq.${cleanPhone}`)
            .limit(1)
            .maybeSingle();
          if (lead) {
            outboundLeadId = lead.id;
            outboundUserId = lead.user_id;
          }
        }

        // If still no user, fall back to admin
        if (!outboundUserId) {
          const { data: adminRole } = await supabase
            .from('user_roles')
            .select('user_id')
            .eq('role', 'admin')
            .limit(1)
            .maybeSingle();
          outboundUserId = adminRole?.user_id || null;
        }

        // Auto-create lead if we have a phone number and user
        if (!outboundLeadId && toNumber && outboundUserId) {
          const { data: newLead } = await supabase
            .from('leads')
            .insert({
              first_name: toNumber,
              phone: toNumber,
              source: 'softphone',
              status: 'Called',
              user_id: outboundUserId,
            })
            .select('id')
            .single();
          if (newLead) {
            outboundLeadId = newLead.id;
            console.log(`Auto-created lead ${outboundLeadId} for outbound softphone call to ${toNumber}`);
          }
        }

        if (outboundLeadId) {
          // Check for a placeholder call record without retell_call_id
          const { data: recentCall } = await supabase
            .from('calls')
            .select('id')
            .eq('lead_id', outboundLeadId)
            .is('retell_call_id', null)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (recentCall) {
            await supabase
              .from('calls')
              .update({ retell_call_id: retellCallId, ...updatePayload })
              .eq('id', recentCall.id);
          } else {
            await supabase.from('calls').insert({
              lead_id: outboundLeadId,
              retell_call_id: retellCallId,
              ...updatePayload,
              direction: 'outbound',
            });
          }
          console.log(`Created/updated outbound call record for ${retellCallId}, lead=${outboundLeadId}`);
        }
      }

      if (isTerminalEvent) {
        // Remove from active_calls
        await supabase
          .from('active_calls')
          .delete()
          .eq('retell_call_id', retellCallId);

        // Update lead with post-call data
        if (leadId) {
          const leadUpdate: Record<string, any> = {
            status: answeredByMachine ? 'Voicemail' : 'Called',
            reached: answeredByMachine ? 'false' : (durationSeconds > 5 ? 'true' : 'false'),
          };

          // Save sentiment to lead
          if (updatePayload.sentiment_score) {
            // no direct column on leads for sentiment, but we track via calls
          }

          // Save detected intent
          if (updatePayload.detected_intent) {
            leadUpdate.note = (leadUpdate.note || '') + `\n[AI Intent: ${updatePayload.detected_intent}]`;
          }

          // If call was successful and long enough, mark as Contacted
          if (!answeredByMachine && durationSeconds > 30) {
            leadUpdate.status = 'Contacted';
          }

          // If booking was detected in call analysis
          if (callData.call_analysis?.custom_analysis_data?.booked === true ||
              callData.call_analysis?.call_summary?.toLowerCase().includes('orientation booked') ||
              callData.call_analysis?.call_summary?.toLowerCase().includes('appointment booked')) {
            leadUpdate.status = 'Booked';
          }

          await supabase.from('leads').update(leadUpdate).eq('id', leadId);
          console.log(`Lead ${leadId} updated: status=${leadUpdate.status}, reached=${leadUpdate.reached}`);
        }

        // ─── Auto-create Follow-up if call analysis says follow_up_needed ───
        if (leadId && !answeredByMachine && durationSeconds > 10) {
          try {
            const followUpNeeded =
              callData.call_analysis?.custom_analysis_data?.follow_up_needed === true ||
              callData.call_analysis?.custom_analysis_data?.follow_up_needed === 'true';

            if (followUpNeeded) {
              // Schedule follow-up 2 days from now at 10:00 AM
              const followUpDate = new Date();
              followUpDate.setDate(followUpDate.getDate() + 2);
              followUpDate.setHours(10, 0, 0, 0);

              // Get lead's assigned user or first admin
              const { data: leadForFollowup } = await supabase
                .from('leads')
                .select('user_id, first_name, last_name, child_name')
                .eq('id', leadId)
                .maybeSingle();

              let assignedUserId = leadForFollowup?.user_id;
              if (!assignedUserId) {
                const { data: adminUser } = await supabase
                  .from('user_roles')
                  .select('user_id')
                  .eq('role', 'admin')
                  .limit(1)
                  .maybeSingle();
                assignedUserId = adminUser?.user_id;
              }
              if (!assignedUserId) {
                const { data: anyUser } = await supabase
                  .from('profiles')
                  .select('id')
                  .limit(1)
                  .maybeSingle();
                assignedUserId = anyUser?.id;
              }

              if (assignedUserId) {
                const parentName = [leadForFollowup?.first_name, leadForFollowup?.last_name].filter(Boolean).join(' ') || 'Lead';
                const childName = leadForFollowup?.child_name || '';
                const summaryNote = callData.call_analysis?.call_summary || 'Follow-up needed after AI call';

                await supabase.from('follow_ups').insert({
                  lead_id: leadId,
                  user_id: assignedUserId,
                  due_date: followUpDate.toISOString(),
                  type: 'call',
                  title: `Follow-up: ${parentName}${childName ? ' (re: ' + childName + ')' : ''}`,
                  notes: summaryNote,
                  status: 'pending',
                  priority: 'medium',
                });
                console.log(`Auto-created follow-up for lead ${leadId}, due ${followUpDate.toISOString()}`);
              }
            }
          } catch (fuErr) {
            console.warn("Auto follow-up creation error (non-fatal):", fuErr);
          }
        }

        // ─── Fire Triggers ───
        const triggerEvent = answeredByMachine ? 'call.missed' : 'call.completed';
        try {
          // Get lead data for trigger context
          let triggerData: Record<string, any> = {
            call_id: retellCallId,
            lead_id: leadId,
            duration: durationSeconds,
            direction: isInbound ? 'inbound' : 'outbound',
          };

          if (leadId) {
            const { data: leadData } = await supabase
              .from('leads')
              .select('first_name, last_name, phone, email, user_id')
              .eq('id', leadId)
              .maybeSingle();
            if (leadData) {
              triggerData = { ...triggerData, ...leadData };
            }
          }

          await supabase.functions.invoke('trigger-engine', {
            body: { event: triggerEvent, data: triggerData },
          });
          console.log(`Trigger engine invoked for ${triggerEvent}`);
        } catch (trigErr) {
          console.warn("Trigger engine error (non-fatal):", trigErr);
        }

        // ─── Auto-trigger AI Lead Scoring after call completion ───
        if (leadId && !answeredByMachine && durationSeconds > 10) {
          try {
            const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
            if (LOVABLE_API_KEY) {
              // Gather lead + call history for scoring
              const { data: scoreLead } = await supabase.from('leads').select('*').eq('id', leadId).maybeSingle();
              const { data: scoreCalls } = await supabase.from('calls').select('duration_seconds, sentiment_score, detected_intent, call_successful, disposition').eq('lead_id', leadId).limit(20);
              const { data: scoreSms } = await supabase.from('sms_messages').select('direction').eq('lead_id', leadId).limit(50);

              if (scoreLead) {
                const scorePrompt = `Score this lead 0-100 for conversion likelihood:\nName: ${scoreLead.first_name} ${scoreLead.last_name}\nStatus: ${scoreLead.status}\nReached: ${scoreLead.reached}\nInterested: ${scoreLead.interested}\nTotal calls: ${(scoreCalls || []).length}\nAvg sentiment: ${(scoreCalls || []).filter(c => c.sentiment_score).reduce((s, c) => s + c.sentiment_score, 0) / Math.max(1, (scoreCalls || []).filter(c => c.sentiment_score).length)}\nSMS count: ${(scoreSms || []).length}\nNotes: ${scoreLead.note || 'None'}`;

                const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
                  method: "POST",
                  headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
                  body: JSON.stringify({
                    model: "google/gemini-2.5-flash-lite",
                    messages: [
                      { role: "system", content: "You are a lead scoring expert. Return ONLY a JSON object with score (0-100) and reasoning (1 sentence)." },
                      { role: "user", content: scorePrompt },
                    ],
                    tools: [{
                      type: "function",
                      function: {
                        name: "set_lead_score",
                        description: "Set lead conversion score",
                        parameters: {
                          type: "object",
                          properties: {
                            score: { type: "integer", description: "Score 0-100" },
                            reasoning: { type: "string", description: "Brief explanation" },
                          },
                          required: ["score", "reasoning"],
                          additionalProperties: false,
                        },
                      },
                    }],
                    tool_choice: { type: "function", function: { name: "set_lead_score" } },
                  }),
                });

                if (aiRes.ok) {
                  const aiData = await aiRes.json();
                  const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
                  if (toolCall) {
                    const args = JSON.parse(toolCall.function.arguments);
                    await supabase.from('leads').update({ ai_score: args.score }).eq('id', leadId);
                    console.log(`Auto AI score: ${args.score} for lead ${leadId}`);
                  }
                }
              }
            }
          } catch (scoreErr) {
            console.warn("Auto AI scoring error (non-fatal):", scoreErr);
          }
        }
      }

      console.log(`Call ${retellCallId} ${isTerminalEvent ? 'ended' : 'updated'}: status=${callStatus}, duration=${durationSeconds}s, cost=${cost}, amd=${answeredByMachine}, reason=${disconnectReason}, sentiment=${userSentiment}, inbound=${isInbound}, event=${event}`);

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
async function findAvailableAgent(supabase: any): Promise<string | null> {
  try {
    const { data: groups } = await supabase
      .from('ring_groups')
      .select('id, strategy')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (!groups || groups.length === 0) return null;

    for (const group of groups) {
      const { data: members } = await supabase
        .from('ring_group_members')
        .select('member_user_id, priority')
        .eq('ring_group_id', group.id)
        .order('priority', { ascending: true });

      if (!members || members.length === 0) continue;

      const memberIds = members.map((m: any) => m.member_user_id);

      const { data: statuses } = await supabase
        .from('agent_status')
        .select('user_id, status')
        .in('user_id', memberIds)
        .eq('status', 'online');

      const onlineIds = (statuses || []).map((s: any) => s.user_id);
      if (onlineIds.length === 0) continue;

      const { data: activeCalls } = await supabase
        .from('active_calls')
        .select('user_id')
        .in('user_id', onlineIds)
        .eq('status', 'in-progress');

      const busyIds = new Set((activeCalls || []).map((c: any) => c.user_id));
      const availableIds = onlineIds.filter((id: string) => !busyIds.has(id));

      if (availableIds.length === 0) continue;

      if (group.strategy === 'sequential' || group.strategy === 'round_robin') {
        const sortedMembers = members.filter((m: any) => availableIds.includes(m.member_user_id));
        if (sortedMembers.length > 0) return sortedMembers[0].member_user_id;
      }

      return availableIds[0];
    }

    return null;
  } catch (err) {
    console.error("Ring group routing error:", err);
    return null;
  }
}
