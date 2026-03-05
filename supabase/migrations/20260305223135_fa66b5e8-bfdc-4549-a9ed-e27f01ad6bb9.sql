
-- SMS sequences table for drip campaigns
CREATE TABLE public.sms_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  description text DEFAULT '',
  is_active boolean DEFAULT false,
  trigger_event text DEFAULT 'manual',
  sub_account_id uuid REFERENCES public.sub_accounts(id) ON DELETE SET NULL,
  enrolled_count integer DEFAULT 0,
  completed_count integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sms_sequences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own SMS sequences"
  ON public.sms_sequences FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- SMS sequence steps
CREATE TABLE public.sms_sequence_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sequence_id uuid NOT NULL REFERENCES public.sms_sequences(id) ON DELETE CASCADE,
  step_order integer NOT NULL DEFAULT 0,
  delay_minutes integer NOT NULL DEFAULT 0,
  message_body text NOT NULL,
  template_id uuid REFERENCES public.sms_templates(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sms_sequence_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own sequence steps"
  ON public.sms_sequence_steps FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.sms_sequences s WHERE s.id = sms_sequence_steps.sequence_id AND s.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.sms_sequences s WHERE s.id = sms_sequence_steps.sequence_id AND s.user_id = auth.uid()));

-- SMS sequence enrollments
CREATE TABLE public.sms_sequence_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sequence_id uuid NOT NULL REFERENCES public.sms_sequences(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  current_step integer DEFAULT 0,
  status text DEFAULT 'active',
  next_send_at timestamptz,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  user_id uuid NOT NULL
);

ALTER TABLE public.sms_sequence_enrollments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own enrollments"
  ON public.sms_sequence_enrollments FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Sub-account usage limits stored in sub_accounts.settings JSON (no schema change needed)
-- Add index on sms_sequences for user lookup
CREATE INDEX idx_sms_sequences_user ON public.sms_sequences(user_id);
