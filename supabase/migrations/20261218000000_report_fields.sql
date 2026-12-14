-- Fields for the formal trial work report.
alter table public.trials add column if not exists scope_of_work text;
alter table public.trials add column if not exists client_pic_name text;
alter table public.trials add column if not exists client_pic_title text;
-- Who signs the report for SCS ("Disiapkan oleh").
alter table public.settings add column if not exists signer_name text;
alter table public.settings add column if not exists signer_title text;
