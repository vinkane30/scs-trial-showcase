-- Rate limiting for password login. client_hash = HMAC(ip, server secret); not reversible.
create table if not exists public.login_attempts (
  id bigint generated always as identity primary key,
  client_hash text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists login_attempts_lookup_idx on public.login_attempts (client_hash, attempted_at desc);
alter table public.login_attempts enable row level security;
-- no policies: server (service role) only
