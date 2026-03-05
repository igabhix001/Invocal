
-- SMS templates table for quick replies
CREATE TABLE public.sms_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  body text NOT NULL,
  category text DEFAULT 'general',
  is_active boolean DEFAULT true,
  uses_count integer DEFAULT 0,
  sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sms_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own SMS templates"
  ON public.sms_templates FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Add realtime for sms_templates
ALTER PUBLICATION supabase_realtime ADD TABLE public.sms_templates;
