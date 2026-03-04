
-- Availability schedule: defines working hours per day of week
CREATE TABLE public.availability_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday
  start_time time NOT NULL DEFAULT '09:00',
  end_time time NOT NULL DEFAULT '17:00',
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, day_of_week)
);

ALTER TABLE public.availability_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own availability"
  ON public.availability_schedules FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Add booking metadata columns to calendar_events
ALTER TABLE public.calendar_events
  ADD COLUMN IF NOT EXISTS booked_by_lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS booking_source text DEFAULT NULL, -- 'ai_agent', 'booking_page', 'manual'
  ADD COLUMN IF NOT EXISTS is_booking boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS booking_token text UNIQUE DEFAULT NULL; -- for public booking page verification

-- Index for fast availability lookups
CREATE INDEX idx_calendar_events_booking ON public.calendar_events(user_id, start_time, end_time) WHERE is_booking = true;
CREATE INDEX idx_availability_user_day ON public.availability_schedules(user_id, day_of_week);
