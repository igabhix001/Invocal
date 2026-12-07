import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isRateLimited } from "../_shared/rate-limit.ts";
import { authenticateCaller, isRetellBalanceError, resolveRetellContext } from "../_shared/retell.ts";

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
    // Rate limit: 20 calls per minute per IP
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    if (await isRateLimited('retell-call', clientIp, 20, 60)) {
      return new Response(
        JSON.stringify({ error: 'Too many requests. Please try again later.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const caller = await authenticateCaller(req, supabase);
    if (!caller) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { phone_number, agent_id, metadata, agency_id, sub_account_id } = await req.json();

    // 1. Resolve and authorize agency Retell API key (never leak across agencies)
    const retellCtx = await resolveRetellContext(supabase, {
      userId: caller.userId,
      isServiceRole: caller.isServiceRole,
      agencyId: agency_id || metadata?.agency_id || null,
      subAccountId: sub_account_id || metadata?.sub_account_id || null,
      leadId: metadata?.lead_id || null,
      campaignId: metadata?.campaign_id || null,
    });

    if (!retellCtx.ok) {
      return new Response(
        JSON.stringify({ error: retellCtx.error, code: retellCtx.code }),
        { status: retellCtx.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const retellKey = retellCtx.retellApiKey;

    // Normalize to E.164 with sensible defaults (India default if not provided)
    const raw = String(phone_number || '').trim();
    const defaultCountry = Deno.env.get('DEFAULT_COUNTRY_CODE') || Deno.env.get('RETELL_DEFAULT_COUNTRY_CODE') || '91';
    const startsWithPlus = raw.startsWith('+');
    const startsWith00 = raw.startsWith('00');
    const onlyDigits = raw.replace(/\D/g, '');

    let digits = onlyDigits;

    // If starts with 00, treat as international without plus
    if (startsWith00 && onlyDigits.length > 2) {
      digits = onlyDigits.substring(2);
    }

    // If original had a plus, keep as is (just ensure 10-15 digits)
    // If 10 digits without country code, prefix default country (India by default)
    // If 11-15 digits and no plus, assume already includes country code
    let formattedPhone = '';
    if (startsWithPlus) {
      formattedPhone = '+' + digits;
    } else if (digits.length === 10) {
      formattedPhone = `+${defaultCountry}${digits}`;
    } else if (digits.length >= 11 && digits.length <= 15) {
      formattedPhone = '+' + digits;
    } else {
      // Attempt cleanup for leading 0 local format (e.g., 0XXXXXXXXXX)
      if (raw.startsWith('0') && digits.length === 11) {
        const local10 = digits.substring(1);
        formattedPhone = `+${defaultCountry}${local10}`;
        digits = `${defaultCountry}${local10}`;
      }
    }

    if (!formattedPhone || (digits.length < 10 || digits.length > 15)) {
      return new Response(
        JSON.stringify({ error: `Invalid phone number: ${raw}. Provide in E.164 or local 10-digit. Resolved: ${formattedPhone || 'invalid'}` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ─── Server-side DNC gate ──────────────────────────────────────────────────
    // Block the call if the number appears in the dnc_numbers table.
    // This protects ALL call paths: Campaign, Queue, Triggers, and direct API.
    try {
      const dncUrl = Deno.env.get('SUPABASE_URL')!;
      const dncKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const dncSb = createClient(dncUrl, dncKey);
      // Normalize stored phones to digits only for comparison
      const digitsOnly = formattedPhone.replace(/\D/g, '');
      let dncQuery = dncSb
        .from('dnc_numbers')
        .select('id, reason')
        .or(`phone.eq.${formattedPhone},phone.eq.${digitsOnly},phone.eq.+${digitsOnly}`)
        .limit(1);
      if (retellCtx.subAccountId) {
        dncQuery = dncQuery.or(`sub_account_id.eq.${retellCtx.subAccountId},sub_account_id.is.null`);
      } else if (retellCtx.agencyId) {
        dncQuery = dncQuery.or(`agency_id.eq.${retellCtx.agencyId},agency_id.is.null`);
      }
      const { data: dncEntry } = await dncQuery.maybeSingle();
      if (dncEntry) {
        console.log(`[DNC BLOCKED] ${formattedPhone} is on the Do Not Call list.`);
        return new Response(
          JSON.stringify({
            error: 'This number is on the Do Not Call list and cannot be dialed.',
            code: 'DNC_BLOCKED',
            reason: dncEntry.reason || null,
          }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } catch (dncErr) {
      // Non-fatal: log but do not block the call if DNC lookup itself fails
      console.error('[DNC check error]', dncErr);
    }
    // ──────────────────────────────────────────────────────────────────────────

    // Resolve agent_id with minimal dependencies: body -> env -> (optional) DB
    let retellAgentId = agent_id || Deno.env.get('RETELL_AGENT_ID') || '';
    if (!retellAgentId) {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        if (supabaseUrl && serviceKey) {
          const sb = createClient(supabaseUrl, serviceKey);
          const { data } = await sb
            .from('app_settings')
            .select('value')
            .eq('key', 'retell_agent_id')
            .maybeSingle();
          retellAgentId = data?.value || '';
        }
      } catch (_) {
        // ignore optional DB lookup failures
      }
    }

    const fromEnv = Deno.env.get('RETELL_AI_PHONE_NUMBER') || Deno.env.get('RETELL_FROM_NUMBER') || '';
    let fromNumber: string | undefined = undefined;
    if (fromEnv) {
      const fd = fromEnv.replace(/\D/g, '');
      if (fromEnv.startsWith('+') && fd.length >= 10 && fd.length <= 15) {
        fromNumber = fromEnv;
      }
    }

    if (!retellAgentId) {
      return new Response(
        JSON.stringify({ error: 'RETELL_AGENT_ID not configured. Set it in Admin > Settings.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Look up full lead data to pass as dynamic variables to Retell
    let dynamicVars: Record<string, string> = {};
    if (metadata?.lead_id) {
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const lookupSb = createClient(supabaseUrl, supabaseKey);
      
      const { data: leadData } = await lookupSb
        .from('leads')
        .select('first_name, last_name, phone, email, child_name, child_age, child_gender, city, state, address, reason, status, note, source, interested, time_preference')
        .eq('id', metadata.lead_id)
        .maybeSingle();
      
      if (leadData) {
        const gender = (leadData.child_gender || '').toLowerCase();
        const pronoun = gender === 'male' ? 'he' : gender === 'female' ? 'she' : 'they';
        const possessive = gender === 'male' ? 'his' : gender === 'female' ? 'her' : 'their';
        const himHer = gender === 'male' ? 'him' : gender === 'female' ? 'her' : 'them';
        
        // Fetch centers configuration (supports both 'call_centers' and 'thinkright_centers')
        const { data: settingsRows } = await lookupSb
          .from('app_settings')
          .select('key, value')
          .in('key', ['call_centers', 'thinkright_centers', 'default_center_id', 'app_name', 'session_timings', 'orientation_timings']);

        const settingsMap = new Map((settingsRows || []).map((r: { key: string; value: string }) => [r.key, r.value]));
        const centersRaw = settingsMap.get('call_centers') || settingsMap.get('thinkright_centers');
        const defaultCenterValue = settingsMap.get('default_center_id');
        const appName = settingsMap.get('app_name') || 'INVOCAL';

        // Find matching center based on lead's city
        let selectedCenter: Record<string, string> | null = null;
        if (centersRaw) {
          try {
            const centers = JSON.parse(centersRaw) as Array<Record<string, string>>;
            selectedCenter = centers.find((c) =>
              (c.city || '').toLowerCase() === (leadData.city || '').toLowerCase()
            ) || null;
            
            // Fallback to default center if no match
            if (!selectedCenter && defaultCenterValue) {
              selectedCenter = centers.find((c) => c.id === defaultCenterValue) || null;
            }
            
            // Final fallback to first center
            if (!selectedCenter && centers.length > 0) {
              selectedCenter = centers[0];
            }
          } catch (e) {
            console.error('Error parsing centers:', e);
          }
        }
        
        // Fetch session/appointment timings (supports 'session_timings' and 'orientation_timings')
        const timingsRaw = settingsMap.get('session_timings') || settingsMap.get('orientation_timings');
        
        // Calculate next 2 available orientation slots with FULL DATE and 24H TIME
        let orientationDay1 = '';
        let time1 = '';
        let orientationDay2 = '';
        let time2 = '';
        let orientationDate1 = '';
        let orientationTime24_1 = '';
        let orientationDate2 = '';
        let orientationTime24_2 = '';
        
        if (timingsRaw) {
          try {
            const timings = JSON.parse(timingsRaw);
            const now = new Date();
            const slots: Array<{day: string, time: string, date: Date, time24: string}> = [];
            
            // Generate slots for next 14 days
            for (let i = 1; i <= 14; i++) {
              const date = new Date(now);
              date.setDate(date.getDate() + i);
              const dayOfWeek = date.getDay();
              const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
              const availableSlots = isWeekend ? timings.weekend_slots : timings.weekday_slots;
              
              const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
              const dayName = dayNames[dayOfWeek];
              
              for (const slot of availableSlots || []) {
                const time24 = slot.value || slot.time || '10:00';
                slots.push({
                  day: `${dayName}`,
                  time: slot.label,
                  date: date,
                  time24: time24
                });
              }
            }
            
            // Take first 2 slots
            if (slots.length >= 2) {
              orientationDay1 = slots[0].day;
              time1 = slots[0].time;
              orientationDate1 = slots[0].date.toISOString().split('T')[0]; // YYYY-MM-DD
              orientationTime24_1 = slots[0].time24; // HH:MM
              
              orientationDay2 = slots[1].day;
              time2 = slots[1].time;
              orientationDate2 = slots[1].date.toISOString().split('T')[0]; // YYYY-MM-DD
              orientationTime24_2 = slots[1].time24; // HH:MM
            }
          } catch (e) {
            console.error('Error parsing timings:', e);
          }
        }
        
        dynamicVars = {
          firstName: leadData.first_name || '',
          lastName: leadData.last_name || '',
          phone: leadData.phone || '',
          email: leadData.email || '',
          childName: leadData.child_name || '',
          childAge: leadData.child_age || '',
          childGender: pronoun,
          childGenderPossessive: possessive,
          childGenderHimHer: himHer,
          city: leadData.city || '',
          state: leadData.state || '',
          address: leadData.address || '',
          reason: leadData.reason || '',
          leadSource: leadData.source || '',
          status: leadData.status || '',
          notes: leadData.note || '',
          interested: leadData.interested || '',
          timePreference: leadData.time_preference || '',
          // Center information
          centerName: selectedCenter?.name || appName,
          centerCity: selectedCenter?.city || '',
          centerAddress: selectedCenter?.address || '',
          centerPhone: selectedCenter?.phone || '',
          centerEmail: selectedCenter?.email || '',
          // Orientation scheduling (human-readable)
          orientationDay1: orientationDay1,
          time1: time1,
          orientationDay2: orientationDay2,
          time2: time2,
          // Orientation scheduling (machine-readable for booking)
          orientationDate1: orientationDate1,
          orientationTime24_1: orientationTime24_1,
          orientationDate2: orientationDate2,
          orientationTime24_2: orientationTime24_2,
        };
      }
    }

    // Create outbound phone call via Retell AI — with retry on 429
    const createResponse = await fetchWithRetry(
      'https://api.retellai.com/v2/create-phone-call',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${retellKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from_number: fromNumber,
          to_number: formattedPhone,
          agent_id: retellAgentId,
          metadata: metadata || {},
          retell_llm_dynamic_variables: dynamicVars,
          enable_voicemail_detection: true,
        }),
      },
      3,    // max retries
      1500, // base delay ms
    );

    const createData = await createResponse.json();

    if (!createResponse.ok) {
      const message = createData?.error || createData?.message || createData?.detail || 'Retell API error';
      // Detect Retell insufficient balance / payment required error
      if (isRetellBalanceError(createResponse.status, createData)) {
        return new Response(
          JSON.stringify({ 
            error: 'Agency Retell account has insufficient balance. Please top up Retell AI account balance to make calls.', 
            code: 'RETELL_INSUFFICIENT_BALANCE',
            details: createData 
          }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: message, details: createData }),
        { status: createResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Best-effort: track as active call, but never fail the function for this
    if (createData.call_id) {
      try {
        const authHeader = req.headers.get('Authorization');
        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
        if (authHeader && supabaseUrl && serviceKey && anonKey) {
          const sb = createClient(supabaseUrl, serviceKey);
          const anonSb = createClient(supabaseUrl, anonKey);
          const token = authHeader.replace('Bearer ', '');
          const { data: claims } = await anonSb.auth.getUser(token);
          const userId = claims?.user?.id || null;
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
      } catch (_) {
        // swallow tracking errors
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
