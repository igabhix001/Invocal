CREATE TABLE IF NOT EXISTS retry_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL, -- 'workflow_step', 'campaign_retry', 'callback'
  payload jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending', -- 'pending', 'completed', 'failed'
  error text,
  run_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS retry_jobs_status_run_at_idx ON retry_jobs (status, run_at);
