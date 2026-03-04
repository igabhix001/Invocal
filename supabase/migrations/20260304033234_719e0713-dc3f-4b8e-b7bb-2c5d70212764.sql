
-- Create warm transfer numbers table
CREATE TABLE public.warm_transfer_numbers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  agent_id TEXT NOT NULL,
  label TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.warm_transfer_numbers ENABLE ROW LEVEL SECURITY;

-- Users manage own transfer numbers
CREATE POLICY "Users manage own warm transfer numbers"
ON public.warm_transfer_numbers
FOR ALL
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Admins view all
CREATE POLICY "Admins view all warm transfer numbers"
ON public.warm_transfer_numbers
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Timestamp trigger
CREATE TRIGGER update_warm_transfer_numbers_updated_at
BEFORE UPDATE ON public.warm_transfer_numbers
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
