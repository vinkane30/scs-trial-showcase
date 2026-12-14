-- Private to-do checklist per trial (admin only, never shown to the client),
-- and the default items every new trial starts with.
alter table public.trials add column if not exists checklist jsonb not null default '[]'::jsonb;
alter table public.settings add column if not exists checklist_template jsonb not null
  default '["Confirm performance ratio and parameters with the client"]'::jsonb;

-- Existing drafts get the default checklist too.
update public.trials
set checklist = jsonb_build_array(jsonb_build_object(
  'id', gen_random_uuid()::text,
  'text', 'Confirm performance ratio and parameters with the client',
  'done', false))
where status = 'draft' and checklist = '[]'::jsonb;

-- Ready-made performance ratio parameters in the saved list (can be edited or deleted in the app).
update public.settings
set param_library = param_library || '[
  {"label": "Performance ratio (PR) sebelum", "label_en": "Performance ratio (PR) before", "unit": "%"},
  {"label": "Performance ratio (PR) sesudah", "label_en": "Performance ratio (PR) after", "unit": "%", "big": true}
]'::jsonb
where id = 1 and not param_library @> '[{"label": "Performance ratio (PR) sebelum"}]'::jsonb;
