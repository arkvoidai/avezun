create table public.spike_check (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

alter table public.spike_check enable row level security;
