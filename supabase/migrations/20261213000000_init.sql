-- SCS Trial Showcase: initial schema
-- One trial = one report. All report fields optional except client, site, date.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Admin allowlist (synced from ADMIN_EMAILS env var by the app on login)
-- ---------------------------------------------------------------------------
create table public.app_admins (
  email text primary key check (email = lower(email))
);
alter table public.app_admins enable row level security;
-- no policies: only the service role (server) reads/writes this table

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.app_admins
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, anon, service_role;

-- ---------------------------------------------------------------------------
-- Settings (single row)
-- ---------------------------------------------------------------------------
create table public.settings (
  id int primary key default 1 check (id = 1),
  company_name text not null default 'SCS',
  logo_path text,
  contact_phone text,
  contact_email text,
  website text,
  default_whatsapp text,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1);
alter table public.settings enable row level security;
create policy settings_admin_all on public.settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Report number counter: SCS-TR-YYYY-NNN
-- ---------------------------------------------------------------------------
create table public.report_counters (
  year int primary key,
  last_no int not null default 0
);
alter table public.report_counters enable row level security;

-- ---------------------------------------------------------------------------
-- Trials
-- ---------------------------------------------------------------------------
create table public.trials (
  id uuid primary key default gen_random_uuid(),
  -- basics
  client_company text not null check (length(trim(client_company)) > 0),
  site_name text not null check (length(trim(site_name)) > 0),
  city text,
  trial_date date not null,
  time_start time,
  time_end time,
  report_no text unique,
  status text not null default 'draft' check (status in ('draft', 'published')),
  slug text unique check (slug is null or length(slug) >= 10),
  pin text check (pin is null or pin ~ '^[0-9]{4,6}$'),
  pin_version int not null default 0,
  expires_at timestamptz,
  published_at timestamptz,
  cover_photo_id uuid,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- site & system
  capacity_kwp numeric,
  installation_type text check (installation_type is null or installation_type in ('rooftop', 'ground', 'carport')),
  roof_type text,
  roof_height_m numeric,
  module_brand_model text,
  tilt_deg numeric,
  total_modules int,

  -- trial area
  area_name text,
  modules_cleaned int,
  area_m2 numeric,
  control_area text,

  -- conditions & crew
  weather text,
  wind_ms numeric,
  ambient_c numeric,
  module_c numeric,
  irradiance_wm2 numeric,
  scs_crew text,
  client_attendees text,

  -- water & equipment
  drone_model text,
  ro_unit text,
  source_tds_ppm numeric,
  final_tds_ppm numeric,
  water_used_l numeric,

  -- key results
  spraying_min numeric,
  onsite_min numeric,
  visual_ratings jsonb not null default '{}'::jsonb,  -- {dust:1-5, bird_droppings, water_spots, uniformity, edges}
  perf_current_before_a numeric,
  perf_current_before_irr numeric,
  perf_current_after_a numeric,
  perf_current_after_irr numeric,
  perf_power_before_kw numeric,
  perf_power_before_irr numeric,
  perf_power_after_kw numeric,
  perf_power_after_irr numeric,
  safety_incidents int,
  safety_near_misses int,
  damage_observed text default 'None observed',

  -- narrative
  summary text,
  observations jsonb not null default '[]'::jsonb,   -- ["text", ...]
  limitations jsonb not null default '[]'::jsonb,    -- ["text", ...]
  rec_frequency text,
  rec_program text,
  rec_first_visit_month text,                         -- 'YYYY-MM'
  next_steps jsonb not null default '[]'::jsonb,     -- [{action, owner, date}]

  -- call to action
  cta_whatsapp text,
  cta_message text,
  quotation_path text
);
create index trials_trial_date_idx on public.trials (trial_date desc);
alter table public.trials enable row level security;
create policy trials_admin_all on public.trials
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.assign_report_no()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  y int := extract(year from new.trial_date)::int;
  n int;
begin
  if new.report_no is null then
    insert into public.report_counters (year, last_no) values (y, 1)
    on conflict (year) do update set last_no = public.report_counters.last_no + 1
    returning last_no into n;
    new.report_no := format('SCS-TR-%s-%s', y, lpad(n::text, 3, '0'));
  end if;
  return new;
end;
$$;
create trigger trials_assign_report_no
  before insert on public.trials
  for each row execute function public.assign_report_no();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger trials_touch before update on public.trials
  for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Media
-- ---------------------------------------------------------------------------
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references public.trials(id) on delete cascade,
  path_full text not null,
  path_md text not null,
  path_sm text not null,
  width int not null,
  height int not null,
  category text not null default 'other'
    check (category in ('before', 'after', 'during', 'site', 'hse', 'other')),
  caption text,
  location_label text,
  captured_at timestamptz,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index photos_trial_idx on public.photos (trial_id, sort_order);
alter table public.photos enable row level security;
create policy photos_admin_all on public.photos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.trials
  add constraint trials_cover_photo_fk foreign key (cover_photo_id)
  references public.photos(id) on delete set null;

create table public.photo_pairs (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references public.trials(id) on delete cascade,
  before_photo_id uuid not null references public.photos(id) on delete cascade,
  after_photo_id uuid not null references public.photos(id) on delete cascade,
  label text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index photo_pairs_trial_idx on public.photo_pairs (trial_id, sort_order);
alter table public.photo_pairs enable row level security;
create policy photo_pairs_admin_all on public.photo_pairs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references public.trials(id) on delete cascade,
  path text not null,
  poster_path text,
  title text,
  description text,
  duration_s numeric,
  size_bytes bigint,
  mime text,
  width int,
  height int,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index videos_trial_idx on public.videos (trial_id, sort_order);
alter table public.videos enable row level security;
create policy videos_admin_all on public.videos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Tracking (no IP addresses stored)
-- ---------------------------------------------------------------------------
create table public.page_views (
  id bigint generated always as identity primary key,
  trial_id uuid not null references public.trials(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  user_agent text
);
create index page_views_trial_idx on public.page_views (trial_id, viewed_at desc);
alter table public.page_views enable row level security;
create policy page_views_admin_read on public.page_views
  for select to authenticated using (public.is_admin());

create table public.video_plays (
  id bigint generated always as identity primary key,
  trial_id uuid not null references public.trials(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  played_at timestamptz not null default now(),
  user_agent text
);
create index video_plays_trial_idx on public.video_plays (trial_id, video_id);
alter table public.video_plays enable row level security;
create policy video_plays_admin_read on public.video_plays
  for select to authenticated using (public.is_admin());

-- PIN rate limiting. client_hash = HMAC(ip, server secret); not reversible.
create table public.pin_attempts (
  id bigint generated always as identity primary key,
  trial_id uuid not null references public.trials(id) on delete cascade,
  client_hash text not null,
  attempted_at timestamptz not null default now()
);
create index pin_attempts_lookup_idx on public.pin_attempts (trial_id, attempted_at desc);
alter table public.pin_attempts enable row level security;
-- no policies: server (service role) only

create view public.trial_stats
with (security_invoker = true) as
select
  t.id as trial_id,
  (select count(*) from public.page_views v where v.trial_id = t.id) as views,
  (select max(viewed_at) from public.page_views v where v.trial_id = t.id) as last_viewed_at,
  (select count(*) from public.video_plays p where p.trial_id = t.id) as video_plays
from public.trials t;

-- ---------------------------------------------------------------------------
-- Storage: one private bucket; only admins read/write. Clients get signed URLs.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('trial-media', 'trial-media', false)
on conflict (id) do nothing;

create policy "trial-media admin select" on storage.objects
  for select to authenticated using (bucket_id = 'trial-media' and public.is_admin());
create policy "trial-media admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'trial-media' and public.is_admin());
create policy "trial-media admin update" on storage.objects
  for update to authenticated using (bucket_id = 'trial-media' and public.is_admin());
create policy "trial-media admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'trial-media' and public.is_admin());
