
-- Create intent enum
CREATE TYPE public.call_intent AS ENUM (
  'sales_inquiry', 'support', 'billing', 'existing_customer', 
  'wrong_number', 'emergency', 'general_inquiry', 'unknown'
);

-- Create call_scripts table for dynamic prompt templates per intent
CREATE TABLE public.call_scripts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    intent call_intent NOT NULL,
    name text NOT NULL,
    greeting text NOT NULL DEFAULT '',
    system_prompt text NOT NULL DEFAULT '',
    qualification_questions jsonb DEFAULT '[]'::jsonb,
    objection_responses jsonb DEFAULT '{}'::jsonb,
    escalation_rules jsonb DEFAULT '{}'::jsonb,
    is_active boolean NOT NULL DEFAULT true,
    industry text DEFAULT 'general',
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Add intent and sentiment columns to calls table
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS detected_intent text DEFAULT NULL;
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS sentiment_score integer DEFAULT NULL;
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS intent_confidence numeric DEFAULT NULL;
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS script_id uuid REFERENCES public.call_scripts(id) DEFAULT NULL;
ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS call_quality_score integer DEFAULT NULL;

-- Enable RLS on call_scripts
ALTER TABLE public.call_scripts ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read active scripts
CREATE POLICY "Authenticated users can view active scripts"
ON public.call_scripts
FOR SELECT
TO authenticated
USING (is_active = true);

-- Admins can manage all scripts
CREATE POLICY "Admins can manage scripts"
ON public.call_scripts
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Trigger for updated_at
CREATE TRIGGER update_call_scripts_updated_at
BEFORE UPDATE ON public.call_scripts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Admin can update all calls (for intent tagging)
CREATE POLICY "Admins can update all calls"
ON public.calls
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
