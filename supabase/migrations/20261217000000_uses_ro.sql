-- Pure water (RO/DI) is optional: only mentioned to the client when ticked on the trial.
alter table public.trials add column if not exists uses_ro boolean not null default false;
