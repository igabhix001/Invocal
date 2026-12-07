import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json();
    
    console.log('REQUEST KEYS:', Object.keys(body).join(', '));
    
    // Retell sends parameters in body.args (not body.arguments!)
    let phone, date, start_time, source, user_id, lead_id, title;
    
    if (body.args) {
      // Retell format: { call: {...}, name: "bookAppointment", args: { date, phone, ... } }
      ({ phone, date, start_time, source, user_id, lead_id, title } = body.args);
      console.log('EXTRACTED FROM: body.args');
    } else if (body.arguments) {
      // Alternative format
      ({ phone, date, start_time, source, user_id, lead_id, title } = body.arguments);
      console.log('EXTRACTED FROM: body.arguments');
    } else if (body.date || body.phone) {
      // Direct in body
      ({ phone, date, start_time, source, user_id, lead_id, title } = body);
      console.log('EXTRACTED FROM: body (direct)');
    } else {
      console.log('ERROR: Could not find parameters in body.args, body.arguments, or body');
    }
    
    source = source || 'manual';
    
    console.log('FINAL PARAMS:', JSON.stringify({ user_id, lead_id, phone, date, start_time, title, source }, null, 2));

    if (!date || !start_time) {
      return new Response(JSON.stringify({ error: 'date and start_time are required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Auto-resolve user_id if not provided (use first admin or any user)
    let resolvedUserId = user_id;
    if (!resolvedUserId) {
      const { data: adminUser } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'admin')
        .limit(1)
        .maybeSingle();
      
      if (adminUser) {
        resolvedUserId = adminUser.user_id;
      } else {
        // Fallback to any user
        const { data: anyUser } = await supabase
          .from('profiles')
          .select('id')
          .limit(1)
          .maybeSingle();
        resolvedUserId = anyUser?.id;
      }
    }

    if (!resolvedUserId) {
      return new Response(JSON.stringify({ error: 'No user found to assign appointment' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Auto-resolve lead_id from phone if provided
    let resolvedLeadId = lead_id;
    if (!resolvedLeadId && phone) {
      const normalizedPhone = phone.replace(/\D/g, '');
      const { data: lead } = await supabase
        .from('leads')
        .select('id')
        .or(`phone.eq.${phone},phone.eq.+${normalizedPhone},phone.ilike.%${normalizedPhone}`)
        .limit(1)
        .maybeSingle();
      resolvedLeadId = lead?.id;
    }

    const SLOT_DURATION_MIN = 30;
    const [startH, startM] = start_time.split(':').map(Number);
    const slotStart = new Date(`${date}T${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')}:00`);
    const slotEnd = new Date(slotStart.getTime() + SLOT_DURATION_MIN * 60000);

    // Double-check availability (prevent race conditions)
    const { data: conflicts } = await supabase
      .from('calendar_events')
      .select('id')
      .eq('user_id', resolvedUserId)
      .lt('start_time', slotEnd.toISOString())
      .gt('end_time', slotStart.toISOString());

    // Also check events without end_time (assume 30 min)
    const { data: noEndConflicts } = await supabase
      .from('calendar_events')
      .select('id, start_time')
      .eq('user_id', resolvedUserId)
      .is('end_time', null)
      .gte('start_time', new Date(slotStart.getTime() - SLOT_DURATION_MIN * 60000).toISOString())
      .lte('start_time', slotStart.toISOString());

    const hasConflict = (conflicts && conflicts.length > 0) ||
      (noEndConflicts && noEndConflicts.some((e: any) => {
        const eStart = new Date(e.start_time);
        const eEnd = new Date(eStart.getTime() + SLOT_DURATION_MIN * 60000);
        return slotStart < eEnd && slotEnd > eStart;
      }));

    if (hasConflict) {
      return new Response(JSON.stringify({ error: 'Time slot is no longer available', code: 'CONFLICT' }), {
        status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Generate a booking token
    const bookingToken = crypto.randomUUID();

    // Look up lead name & tenant scope if lead_id provided
    let eventTitle = title || 'Orientation Appointment';
    let resolvedSubAccountId: string | null = null;
    let resolvedAgencyId: string | null = null;
    if (resolvedLeadId) {
      const { data: lead } = await supabase
        .from('leads')
        .select('first_name, last_name, child_name, sub_account_id, agency_id')
        .eq('id', resolvedLeadId)
        .maybeSingle();
      if (lead) {
        resolvedSubAccountId = lead.sub_account_id || null;
        resolvedAgencyId = lead.agency_id || null;
        if (!title) {
          const childPart = lead.child_name ? ` - ${lead.child_name}` : '';
          eventTitle = `Orientation: ${lead.first_name} ${lead.last_name || ''}${childPart}`.trim();
        }
      }
    }

    // Create the calendar event
    const { data: event, error: insertErr } = await supabase
      .from('calendar_events')
      .insert({
        user_id: resolvedUserId,
        title: eventTitle,
        event_type: 'meeting',
        start_time: slotStart.toISOString(),
        end_time: slotEnd.toISOString(),
        lead_id: resolvedLeadId || null,
        booked_by_lead_id: resolvedLeadId || null,
        booking_source: source,
        is_booking: true,
        booking_token: bookingToken,
        ...(resolvedSubAccountId ? { sub_account_id: resolvedSubAccountId } : {}),
        ...(resolvedAgencyId ? { agency_id: resolvedAgencyId } : {}),
      })
      .select()
      .single();

    if (insertErr) {
      console.error('INSERT ERROR:', insertErr);
      throw insertErr;
    }

    return new Response(JSON.stringify({
      success: true,
      event,
      booking_token: bookingToken,
      message: `Appointment booked for ${date} at ${start_time}`,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
