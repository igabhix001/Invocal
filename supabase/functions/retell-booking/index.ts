import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

/**
 * Retell AI Booking Webhook
 * Called by the Retell AI agent during calls to check availability and book appointments.
 * 
 * Actions:
 * - check_availability: Returns available 30-min slots for the next 7 days
 * - book_appointment: Books a specific slot
 */
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json();
    const { action, user_id, lead_id, date, start_time, lead_name, lead_phone } = body;

    if (!user_id) {
      return new Response(JSON.stringify({ error: 'user_id is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'check_availability') {
      // Get availability schedule
      const { data: schedules } = await supabase
        .from('availability_schedules')
        .select('*')
        .eq('user_id', user_id)
        .eq('is_available', true);

      const effectiveSchedules = (schedules && schedules.length > 0) 
        ? schedules 
        : [1, 2, 3, 4, 5].map(d => ({ day_of_week: d, start_time: '09:00', end_time: '17:00' }));

      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 7);

      const { data: existingEvents } = await supabase
        .from('calendar_events')
        .select('start_time, end_time')
        .eq('user_id', user_id)
        .gte('start_time', startDate.toISOString())
        .lt('start_time', endDate.toISOString());

      const slots: string[] = [];
      const SLOT_MINS = 30;

      for (let d = 0; d < 7; d++) {
        const currentDate = new Date(startDate);
        currentDate.setDate(currentDate.getDate() + d);
        const dayOfWeek = currentDate.getDay();

        const schedule = effectiveSchedules.find((s: any) => s.day_of_week === dayOfWeek);
        if (!schedule) continue;

        const [startH, startM] = (schedule as any).start_time.split(':').map(Number);
        const [endH, endM] = (schedule as any).end_time.split(':').map(Number);

        const dayStart = new Date(currentDate);
        dayStart.setHours(startH, startM, 0, 0);
        const dayEnd = new Date(currentDate);
        dayEnd.setHours(endH, endM, 0, 0);

        const now = new Date();
        const effectiveStart = dayStart < now ? new Date(Math.ceil(now.getTime() / (SLOT_MINS * 60000)) * SLOT_MINS * 60000) : dayStart;

        let slotStart = new Date(effectiveStart);
        while (slotStart < dayEnd) {
          const slotEnd = new Date(slotStart.getTime() + SLOT_MINS * 60000);
          if (slotEnd > dayEnd) break;

          const hasConflict = (existingEvents || []).some((ev: any) => {
            const evStart = new Date(ev.start_time);
            const evEnd = ev.end_time ? new Date(ev.end_time) : new Date(evStart.getTime() + SLOT_MINS * 60000);
            return slotStart < evEnd && slotEnd > evStart;
          });

          if (!hasConflict) {
            const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][currentDate.getDay()];
            const month = currentDate.toLocaleString('en-US', { month: 'long' });
            const day = currentDate.getDate();
            const timeStr = `${String(slotStart.getHours()).padStart(2, '0')}:${String(slotStart.getMinutes()).padStart(2, '0')}`;
            slots.push(`${dayName}, ${month} ${day} at ${timeStr}`);
          }

          slotStart = slotEnd;
        }
      }

      // Return max 10 slots to keep it conversational
      const topSlots = slots.slice(0, 10);

      return new Response(JSON.stringify({
        available_slots: topSlots,
        total_available: slots.length,
        message: topSlots.length > 0
          ? `I have ${slots.length} available slots in the next 7 days. Here are some options: ${topSlots.join(', ')}.`
          : 'Unfortunately there are no available slots in the next 7 days.',
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'book_appointment') {
      if (!date || !start_time) {
        return new Response(JSON.stringify({ error: 'date and start_time are required' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Create/find lead if lead info provided
      let resolvedLeadId = lead_id;
      if (!resolvedLeadId && lead_name && lead_phone) {
        const { data: newLead } = await supabase
          .from('leads')
          .insert({
            first_name: lead_name.split(' ')[0] || lead_name,
            last_name: lead_name.split(' ').slice(1).join(' ') || '',
            phone: lead_phone,
            user_id,
            status: 'Waiting',
            reason: 'Booked via AI agent call',
            source: 'ai_agent',
          })
          .select('id')
          .single();
        resolvedLeadId = newLead?.id;
      }

      // Check for conflicts
      const [startH, startM] = start_time.split(':').map(Number);
      const slotStart = new Date(`${date}T${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')}:00`);
      const slotEnd = new Date(slotStart.getTime() + 30 * 60000);

      const { data: conflicts } = await supabase
        .from('calendar_events')
        .select('id')
        .eq('user_id', user_id)
        .lt('start_time', slotEnd.toISOString())
        .gt('end_time', slotStart.toISOString());

      if (conflicts && conflicts.length > 0) {
        return new Response(JSON.stringify({
          success: false,
          message: 'That time slot is no longer available. Would you like to pick another time?',
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const bookingToken = crypto.randomUUID();
      const eventTitle = lead_name ? `Appointment with ${lead_name}` : 'AI Agent Booking';

      const { data: event, error: insertErr } = await supabase
        .from('calendar_events')
        .insert({
          user_id,
          title: eventTitle,
          event_type: 'meeting',
          start_time: slotStart.toISOString(),
          end_time: slotEnd.toISOString(),
          lead_id: resolvedLeadId || null,
          booked_by_lead_id: resolvedLeadId || null,
          booking_source: 'ai_agent',
          is_booking: true,
          booking_token: bookingToken,
        })
        .select()
        .single();

      if (insertErr) throw insertErr;

      // Log the booking as an audit note
      await supabase.from('audit_logs').insert({
        user_id,
        action: `AI Agent booked appointment: "${eventTitle}" on ${date} at ${start_time}`,
        target: event?.id || null,
        level: 'info',
      });

      return new Response(JSON.stringify({
        success: true,
        message: `Your appointment has been booked for ${date} at ${start_time}. You're all set!`,
        event,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Invalid action. Use check_availability or book_appointment.' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
