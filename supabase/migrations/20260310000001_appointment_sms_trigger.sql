-- Create notifications table if it doesn't exist
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES leads(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  phone TEXT,
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- RLS policies for notifications
CREATE POLICY "Users can view their own notifications"
  ON notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own notifications"
  ON notifications FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Function to send SMS notification when appointment is created/updated
CREATE OR REPLACE FUNCTION send_appointment_sms_notification()
RETURNS TRIGGER AS $$
DECLARE
  v_supabase_url TEXT;
  v_service_role_key TEXT;
BEGIN
  -- Only send SMS for bookings (not manual events)
  IF NEW.is_booking = TRUE AND NEW.lead_id IS NOT NULL THEN
    -- Get Supabase URL and service role key from environment
    v_supabase_url := current_setting('app.settings.supabase_url', true);
    v_service_role_key := current_setting('app.settings.service_role_key', true);
    
    -- Call the Edge Function asynchronously using pg_net
    PERFORM
      net.http_post(
        url := v_supabase_url || '/functions/v1/send-appointment-sms',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || v_service_role_key
        ),
        body := jsonb_build_object(
          'appointment_id', NEW.id
        )
      );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for new appointments
DROP TRIGGER IF EXISTS on_appointment_created ON calendar_events;
CREATE TRIGGER on_appointment_created
  AFTER INSERT ON calendar_events
  FOR EACH ROW
  EXECUTE FUNCTION send_appointment_sms_notification();

-- Create trigger for updated appointments
DROP TRIGGER IF EXISTS on_appointment_updated ON calendar_events;
CREATE TRIGGER on_appointment_updated
  AFTER UPDATE ON calendar_events
  FOR EACH ROW
  WHEN (OLD.start_time IS DISTINCT FROM NEW.start_time)
  EXECUTE FUNCTION send_appointment_sms_notification();

-- Enable pg_net extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Grant necessary permissions (only if net schema exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'net') THEN
    GRANT USAGE ON SCHEMA net TO postgres, anon, authenticated, service_role;
    GRANT ALL ON ALL TABLES IN SCHEMA net TO postgres, anon, authenticated, service_role;
    GRANT ALL ON ALL SEQUENCES IN SCHEMA net TO postgres, anon, authenticated, service_role;
    GRANT ALL ON ALL ROUTINES IN SCHEMA net TO postgres, anon, authenticated, service_role;
  END IF;
END $$;
