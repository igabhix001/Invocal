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

    const { user_id, date, days_ahead = 7 } = await req.json();

    if (!user_id) {
      return new Response(JSON.stringify({ error: 'user_id is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get availability schedule for the user
    const { data: schedules, error: schedErr } = await supabase
      .from('availability_schedules')
      .select('*')
      .eq('user_id', user_id)
      .eq('is_available', true);

    if (schedErr) throw schedErr;

    if (!schedules || schedules.length === 0) {
      // Default: Mon-Fri 9am-5pm
      const defaultSchedule = [1, 2, 3, 4, 5].map(d => ({
        day_of_week: d,
        start_time: '09:00',
        end_time: '17:00',
      }));
      schedules?.push(...defaultSchedule as any);
    }

    // Determine date range
    const startDate = date ? new Date(date) : new Date();
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + days_ahead);

    // Get existing bookings in range
    const { data: existingEvents, error: evErr } = await supabase
      .from('calendar_events')
      .select('start_time, end_time')
      .eq('user_id', user_id)
      .gte('start_time', startDate.toISOString())
      .lt('start_time', endDate.toISOString())
      .order('start_time');

    if (evErr) throw evErr;

    const SLOT_DURATION_MIN = 30;
    const slots: { date: string; start: string; end: string; available: boolean }[] = [];

    // Generate slots for each day
    for (let d = 0; d < days_ahead; d++) {
      const currentDate = new Date(startDate);
      currentDate.setDate(currentDate.getDate() + d);
      const dayOfWeek = currentDate.getDay(); // 0=Sun

      const schedule = (schedules || []).find((s: any) => s.day_of_week === dayOfWeek);
      if (!schedule) continue;

      const [startH, startM] = (schedule as any).start_time.split(':').map(Number);
      const [endH, endM] = (schedule as any).end_time.split(':').map(Number);

      const dayStart = new Date(currentDate);
      dayStart.setHours(startH, startM, 0, 0);
      const dayEnd = new Date(currentDate);
      dayEnd.setHours(endH, endM, 0, 0);

      // Don't show past slots
      const now = new Date();
      const effectiveStart = dayStart < now ? now : dayStart;

      // Round up to next 30-min boundary
      const mins = effectiveStart.getMinutes();
      if (mins % 30 !== 0) {
        effectiveStart.setMinutes(Math.ceil(mins / 30) * 30, 0, 0);
      } else {
        effectiveStart.setSeconds(0, 0);
      }

      let slotStart = new Date(effectiveStart);
      while (slotStart < dayEnd) {
        const slotEnd = new Date(slotStart);
        slotEnd.setMinutes(slotEnd.getMinutes() + SLOT_DURATION_MIN);

        if (slotEnd > dayEnd) break;

        // Check for conflicts
        const hasConflict = (existingEvents || []).some((ev: any) => {
          const evStart = new Date(ev.start_time);
          const evEnd = ev.end_time ? new Date(ev.end_time) : new Date(evStart.getTime() + 30 * 60000);
          return slotStart < evEnd && slotEnd > evStart;
        });

        const dateStr = currentDate.toISOString().split('T')[0];
        const formatTime = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

        slots.push({
          date: dateStr,
          start: formatTime(slotStart),
          end: formatTime(slotEnd),
          available: !hasConflict,
        });

        slotStart = new Date(slotEnd);
      }
    }

    return new Response(JSON.stringify({
      slots: slots.filter(s => s.available),
      all_slots: slots,
      slot_duration_minutes: SLOT_DURATION_MIN,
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
