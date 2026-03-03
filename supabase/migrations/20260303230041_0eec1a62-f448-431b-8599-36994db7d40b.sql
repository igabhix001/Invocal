
-- Custom field definitions per list
CREATE TABLE public.list_custom_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id uuid REFERENCES public.contact_lists(id) ON DELETE CASCADE NOT NULL,
  field_name text NOT NULL,
  field_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(list_id, field_name)
);

ALTER TABLE public.list_custom_fields ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own list custom fields"
ON public.list_custom_fields
FOR ALL
USING (EXISTS (
  SELECT 1 FROM public.contact_lists cl
  WHERE cl.id = list_custom_fields.list_id AND cl.user_id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.contact_lists cl
  WHERE cl.id = list_custom_fields.list_id AND cl.user_id = auth.uid()
));

-- Custom field values per list member
CREATE TABLE public.list_member_custom_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_member_id uuid REFERENCES public.list_members(id) ON DELETE CASCADE NOT NULL,
  field_id uuid REFERENCES public.list_custom_fields(id) ON DELETE CASCADE NOT NULL,
  value text DEFAULT '',
  UNIQUE(list_member_id, field_id)
);

ALTER TABLE public.list_member_custom_values ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own list member custom values"
ON public.list_member_custom_values
FOR ALL
USING (EXISTS (
  SELECT 1 FROM public.list_members lm
  JOIN public.contact_lists cl ON cl.id = lm.list_id
  WHERE lm.id = list_member_custom_values.list_member_id AND cl.user_id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.list_members lm
  JOIN public.contact_lists cl ON cl.id = lm.list_id
  WHERE lm.id = list_member_custom_values.list_member_id AND cl.user_id = auth.uid()
));
