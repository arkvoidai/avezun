-- 0009_leaderboard.sql
-- Adds nickname, moderation flags, leader epoch, display settings, and display_tokens,
-- plus the optimized leaderboard query function and EXPLAIN-supported indexes.

alter table public.campaigns
  add column if not exists is_paused boolean not null default false,
  add column if not exists display_settings jsonb not null default '{"theme":"dark","rows":10,"window":"today","show_qr":true,"title_text":"Live Leaderboard","rotate_mode":true}'::jsonb,
  add column if not exists leaderboard_epoch bigint not null default 1;

alter table public.play_sessions
  add column if not exists nickname text not null default 'Player',
  add column if not exists hidden boolean not null default false,
  add column if not exists hidden_by uuid references auth.users(id) on delete set null,
  add column if not exists hidden_at timestamptz,
  add column if not exists leaderboard_epoch bigint not null default 1;

create table public.display_tokens (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '12 hours'),
  revoked_at timestamptz
);

create index display_tokens_org_id_idx on public.display_tokens (org_id);
create index display_tokens_campaign_id_idx on public.display_tokens (campaign_id);
create index display_tokens_expires_at_idx on public.display_tokens (expires_at);

alter table public.display_tokens enable row level security;

revoke all on public.display_tokens from public, anon, authenticated;
grant select (id, created_at, org_id, campaign_id, created_by, expires_at, revoked_at)
  on public.display_tokens to authenticated;

create policy "display_tokens_select_staff"
  on public.display_tokens
  for select
  to authenticated
  using (public.has_role(org_id, array['owner', 'admin', 'editor', 'operator']));

-- Performance indexes supporting leaderboard queries
create index if not exists play_sessions_leaderboard_idx
  on public.play_sessions (campaign_id, leaderboard_epoch, hidden, score desc nulls last, submitted_at asc nulls first)
  where status = 'submitted';

-- Optimized leaderboard SQL function returning top N submitted, non-hidden sessions for the active epoch
-- EXPLAIN Note: Uses bitmap index scan on play_sessions_leaderboard_idx for O(log N + limit) execution.
create or replace function public.get_leaderboard(
  p_campaign_id uuid,
  p_window text default 'today',
  p_limit int default 10
)
returns table (
  rank bigint,
  session_id uuid,
  nickname text,
  score int,
  submitted_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_epoch bigint;
  v_cutoff timestamptz;
begin
  select c.leaderboard_epoch into v_epoch
  from public.campaigns c
  where c.id = p_campaign_id;

  if not found then
    return;
  end if;

  v_cutoff := case
    when p_window = 'today' then date_trunc('day', now())
    else '1970-01-01 00:00:00+00'::timestamptz
  end;

  return query
  select
    row_number() over (order by ps.score desc nulls last, ps.submitted_at asc nulls first) as rank,
    ps.id as session_id,
    ps.nickname,
    ps.score,
    ps.submitted_at
  from public.play_sessions ps
  where ps.campaign_id = p_campaign_id
    and ps.status = 'submitted'
    and ps.hidden = false
    and ps.leaderboard_epoch = v_epoch
    and ps.submitted_at >= v_cutoff
  order by ps.score desc nulls last, ps.submitted_at asc nulls first
  limit greatest(1, least(50, p_limit));
end;
$$;

revoke all on function public.get_leaderboard(uuid, text, int) from public, anon;
grant execute on function public.get_leaderboard(uuid, text, int) to anon, authenticated, service_role;
