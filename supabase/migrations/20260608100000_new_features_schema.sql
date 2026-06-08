-- Migration: New features schema additions
-- solo_predictors table
create table if not exists public.solo_predictors (
  id uuid primary key default gen_random_uuid(),
  display_name text not null unique,
  total_points integer not null default 0,
  accuracy_percentage numeric(5,2) not null default 0,
  exact_score_count integer not null default 0,
  predictor_rank_score numeric(8,2) not null default 0,
  predictor_tier text not null default 'Street Predictor',
  has_fan_pass boolean not null default false,
  superpower_double_down integer not null default 1,
  superpower_shield integer not null default 1,
  superpower_exact_score_lock integer not null default 0,
  created_at timestamptz not null default now()
);

-- Add columns to predictions table
alter table public.predictions add column if not exists solo_predictor_id uuid references public.solo_predictors(id);
alter table public.predictions add column if not exists over_under_prediction text check (over_under_prediction in ('over', 'under'));
alter table public.predictions add column if not exists superpower_used text;

-- Add unique constraint for solo predictions
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'predictions_solo_predictor_match_unique'
  ) then
    alter table public.predictions
      add constraint predictions_solo_predictor_match_unique
      unique (solo_predictor_id, match_id);
  end if;
end $$;

-- Add superpower columns to players table
alter table public.players add column if not exists has_fan_pass boolean not null default false;
alter table public.players add column if not exists superpower_double_down integer not null default 1;
alter table public.players add column if not exists superpower_shield integer not null default 1;
alter table public.players add column if not exists superpower_exact_score_lock integer not null default 0;
alter table public.players add column if not exists predictor_tier text not null default 'Street Predictor';
alter table public.players add column if not exists predictor_rank_score numeric(8,2) not null default 0;

-- matchday_mvps table
create table if not exists public.matchday_mvps (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  matchday integer not null,
  points_that_matchday integer not null,
  unique(league_id, matchday)
);

-- reactions table
create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  prediction_id uuid not null references public.predictions(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  emoji text not null check (emoji in ('fire', 'crying_laughing', 'clown', 'eyes')),
  created_at timestamptz not null default now(),
  unique(prediction_id, player_id)
);

-- invite_expires_at on leagues
alter table public.leagues add column if not exists invite_expires_at timestamptz not null default (now() + interval '72 hours');

-- is_tournament_final on matches
alter table public.matches add column if not exists is_tournament_final boolean not null default false;

-- RLS for new tables
alter table public.solo_predictors enable row level security;
alter table public.matchday_mvps enable row level security;
alter table public.reactions enable row level security;

-- solo_predictors policies
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'solo_predictors' and policyname = 'solo_predictors_select_all') then
    create policy "solo_predictors_select_all" on public.solo_predictors for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'solo_predictors' and policyname = 'solo_predictors_insert_all') then
    create policy "solo_predictors_insert_all" on public.solo_predictors for insert with check (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'solo_predictors' and policyname = 'solo_predictors_update_all') then
    create policy "solo_predictors_update_all" on public.solo_predictors for update using (true);
  end if;
end $$;

-- matchday_mvps policies
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'matchday_mvps' and policyname = 'matchday_mvps_select_all') then
    create policy "matchday_mvps_select_all" on public.matchday_mvps for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'matchday_mvps' and policyname = 'matchday_mvps_insert_all') then
    create policy "matchday_mvps_insert_all" on public.matchday_mvps for insert with check (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'matchday_mvps' and policyname = 'matchday_mvps_upsert_all') then
    create policy "matchday_mvps_upsert_all" on public.matchday_mvps for update using (true);
  end if;
end $$;

-- reactions policies
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'reactions' and policyname = 'reactions_select_all') then
    create policy "reactions_select_all" on public.reactions for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'reactions' and policyname = 'reactions_insert_all') then
    create policy "reactions_insert_all" on public.reactions for insert with check (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'reactions' and policyname = 'reactions_update_all') then
    create policy "reactions_update_all" on public.reactions for update using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'reactions' and policyname = 'reactions_delete_all') then
    create policy "reactions_delete_all" on public.reactions for delete using (true);
  end if;
end $$;

-- Indexes
create index if not exists idx_solo_predictors_rank_score on public.solo_predictors(predictor_rank_score desc);
create index if not exists idx_reactions_prediction_id on public.reactions(prediction_id);
create index if not exists idx_reactions_league_id on public.reactions(league_id);
create index if not exists idx_matchday_mvps_league_id on public.matchday_mvps(league_id);
create index if not exists idx_predictions_solo_predictor_id on public.predictions(solo_predictor_id);
