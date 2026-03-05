
-- Add assigned_to column to leads table for lead assignment
ALTER TABLE public.leads ADD COLUMN assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Allow assigned users to view leads assigned to them
CREATE POLICY "Users can view leads assigned to them"
ON public.leads
FOR SELECT
TO authenticated
USING (assigned_to = auth.uid());
