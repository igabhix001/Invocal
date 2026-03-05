
-- Workflow steps table for the visual builder
CREATE TABLE public.workflow_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES public.workflows(id) ON DELETE CASCADE,
  step_order integer NOT NULL DEFAULT 0,
  step_type text NOT NULL DEFAULT 'action',
  action_type text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.workflow_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own workflow steps" ON public.workflow_steps
FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.workflows w WHERE w.id = workflow_steps.workflow_id AND w.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.workflows w WHERE w.id = workflow_steps.workflow_id AND w.user_id = auth.uid()));

-- Trigger execution log for audit trail
CREATE TABLE public.trigger_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger_id uuid NOT NULL REFERENCES public.triggers(id) ON DELETE CASCADE,
  event_data jsonb DEFAULT '{}',
  result text,
  success boolean NOT NULL DEFAULT true,
  executed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.trigger_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own trigger logs" ON public.trigger_logs
FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.triggers t WHERE t.id = trigger_logs.trigger_id AND t.user_id = auth.uid()));

CREATE POLICY "System can insert trigger logs" ON public.trigger_logs
FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.triggers t WHERE t.id = trigger_logs.trigger_id AND t.user_id = auth.uid()));
