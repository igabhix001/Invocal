
-- Add direction column to calls table
ALTER TABLE public.calls ADD COLUMN direction text NOT NULL DEFAULT 'outbound';

-- Enable realtime for calls table
ALTER PUBLICATION supabase_realtime ADD TABLE public.calls;
