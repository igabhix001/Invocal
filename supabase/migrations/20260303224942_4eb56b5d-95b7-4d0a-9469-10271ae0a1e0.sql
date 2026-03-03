
ALTER TABLE public.campaigns
  ADD COLUMN list_id uuid REFERENCES public.contact_lists(id) ON DELETE SET NULL,
  ADD COLUMN script_id uuid REFERENCES public.call_scripts(id) ON DELETE SET NULL,
  ADD COLUMN schedule_days text[] DEFAULT '{Mon,Tue,Wed,Thu,Fri}',
  ADD COLUMN schedule_start_time time DEFAULT '09:00',
  ADD COLUMN schedule_end_time time DEFAULT '17:00',
  ADD COLUMN daily_call_limit integer DEFAULT 50;
