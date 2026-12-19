-- Mithu database. Run this once in Supabase: SQL Editor > New query > paste > Run.
-- Every team member shares the same workspace data.
-- Only emails listed in team_members can read or write anything (enforced by the database itself),
-- and the app also checks ALLOWED_EMAILS. Add your email at the bottom of this file before running it.

create table if not exists team_members (
  email text primary key
);
alter table team_members enable row level security;
drop policy if exists read_self on team_members;
create policy read_self on team_members for select to authenticated using (lower(email) = lower(auth.jwt()->>'email'));

create or replace function is_team_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_members where lower(email) = lower(auth.jwt()->>'email'));
$$;

create table if not exists settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists ideas (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  idea text default '',
  pillar text default 'Marketing',
  format text default 'Talking head reel',
  stage text not null default 'Idea',
  planned_date date,
  plan jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- Manual or CSV-imported Meta Ads days (used when the live Meta connection is not set up)
create table if not exists ad_days (
  day date primary key,
  spend numeric not null default 0,
  impressions numeric not null default 0,
  clicks numeric not null default 0,
  purchases numeric not null default 0,
  revenue numeric not null default 0
);

-- Manual store sales per day (used when Shopify is not connected)
create table if not exists store_days (
  day date primary key,
  orders numeric not null default 0,
  revenue numeric not null default 0
);

-- Manual Instagram post log (used when the live Instagram connection is not set up)
create table if not exists ig_posts (
  id uuid primary key default gen_random_uuid(),
  posted_on date not null,
  title text not null,
  pillar text,
  format text,
  views numeric default 0,
  reach numeric default 0,
  likes numeric default 0,
  comments numeric default 0,
  saves numeric default 0,
  shares numeric default 0,
  follows numeric default 0
);

-- Pillar tags for live Instagram media (media id -> pillar)
create table if not exists media_tags (
  media_id text primary key,
  pillar text not null
);

create table if not exists video_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Untitled video',
  data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists insights (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'overview',
  content jsonb not null,
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['settings','ideas','tasks','ad_days','store_days','ig_posts','media_tags','insights','video_projects'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists team_all on %I', t);
    execute format('create policy team_all on %I for all to authenticated using (is_team_member()) with check (is_team_member())', t);
  end loop;
end $$;

-- >>> Put your login email(s) here, then run the whole file. <<<
insert into team_members (email) values ('you@example.com') on conflict do nothing;
