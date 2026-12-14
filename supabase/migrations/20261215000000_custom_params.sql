-- Custom parameters the admin adds per trial (agreed with the client), plus a reusable list of them.
alter table public.trials add column if not exists custom_params jsonb not null default '[]'::jsonb;
alter table public.settings add column if not exists param_library jsonb not null default '[]'::jsonb;

-- Full company name for the client page footer (only if it was never changed).
alter table public.settings alter column company_name set default 'SCS Karya Nusantara';
update public.settings set company_name = 'SCS Karya Nusantara' where company_name = 'SCS';
