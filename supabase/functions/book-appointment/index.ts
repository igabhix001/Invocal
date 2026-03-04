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

    const { user_id, lead_id, date, start_time, title, source = 'manual' } = await req.json();

    if (!user_id || !date || !start_time) {
      return new Response(JSON.stringify({ error: 'user_id, date, and start_time are required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const SLOT_DURATION_MIN = 30;
    const [startH, startM] = start_time.split(':').map(Number);
    const slotStart = new Date(`${date}T${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')}:00`);
    const slotEnd = new Date(slotStart.getTime() + SLOT_DURATION_MIN * 60000);

    // Double-check availability (prevent race conditions)
    const { data: conflicts } = await supabase
      .from('calendar_events')
      .select('id')
      .eq('user_id', user_id)
      .lt('start_time', slotEnd.toISOString())
      .gt('end_time', slotStart.toISOString());

    // Also check events without end_time (assume 30 min)
    const { data: noEndConflicts } = await supabase
      .from('calendar_events')
      .select('id, start_time')
      .eq('user_id', user_id)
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

    // Look up lead name if lead_id provided
    let eventTitle = title || 'Appointment';
    if (lead_id && !title) {
      const { data: lead } = await supabase.from('leads').select('first_name, last_name').eq('id', lead_id).single();
      if (lead) eventTitle = `Appointment with ${lead.first_name} ${lead.last_name || ''}`.trim();
    }

    // Create the calendar event
    const { data: event, error: insertErr } = await supabase
      .from('calendar_events')
      .insert({
        user_id,
        title: eventTitle,
        event_type: 'meeting',
        start_time: slotStart.toISOString(),
        end_time: slotEnd.toISOString(),
        lead_id: lead_id || null,
        booked_by_lead_id: lead_id || null,
        booking_source: source,
        is_booking: true,
        booking_token: bookingToken,
      })
      .select()
      .single();

    if (insertErr) throw insertErr;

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
