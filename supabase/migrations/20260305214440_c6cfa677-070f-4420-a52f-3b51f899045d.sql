
-- rate_limit_log: only service role should write; no client access needed
CREATE POLICY "No public access to rate limit log"
  ON public.rate_limit_log FOR ALL
  TO authenticated
  USING (false)
  WITH CHECK (false);
