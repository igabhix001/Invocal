-- Atomic increment helper for workflow run counts
-- Called from UI instead of optimistic client-side update to prevent race conditions
CREATE OR REPLACE FUNCTION public.increment_workflow_runs(wf_id uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  UPDATE public.workflows
  SET runs_count = COALESCE(runs_count, 0) + 1
  WHERE id = wf_id;
$$;
