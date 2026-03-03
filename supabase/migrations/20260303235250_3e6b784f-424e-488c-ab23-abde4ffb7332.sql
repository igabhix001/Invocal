
CREATE TABLE public.retell_agents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  description TEXT DEFAULT '',
  is_default BOOLEAN DEFAULT false,
  voice TEXT DEFAULT 'default',
  language TEXT DEFAULT 'en',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.retell_agents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own retell agents"
ON public.retell_agents FOR ALL
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins view all retell agents"
ON public.retell_agents FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_retell_agents_updated_at
BEFORE UPDATE ON public.retell_agents
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
