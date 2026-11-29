-- 0012_speaking.sql
--
-- Speaking (Spreken) track: everyday spoken Dutch + accent coaching.
--
-- Unlike the exam tracks this is NOT level-branched: one curriculum ordered by
-- (unit, position), labelled with a display-only CEFR tag. Availability is
-- positional (task n is open once n-1 is completed), computed in the server
-- component exactly like writing/listening — there is no DB unlock chain.
--
-- Pronunciation is scored in the browser by Azure Speech, which the client
-- reaches with a short-lived token from /api/speech/token. Recordings are
-- never uploaded or stored: only the numeric results land in
-- user_speaking_attempts. user_speech_usage + claim_speech_session cap how many
-- tokens a user can mint per (Amsterdam) day, which bounds Azure spend.
--
-- Applied 2026-11-29 via the Supabase MCP as two entries, `0012_speaking`
-- (sections 1–4 and 6–8) and `0012_speaking_track_stats` (section 5), without the
-- `drop policy if exists` lines: the connector auto-declines statements it
-- deems destructive, and on that fresh schema the drops were no-ops. This file
-- stays the single, re-runnable source.

begin;

-- 1. Profile counters (written only by increment_track_stats — deliberately
--    NOT added to the 0006 column-level UPDATE grant).
alter table public.profiles
  add column if not exists speaking_xp_total integer not null default 0,
  add column if not exists speaking_completed_count integer not null default 0;

-- 2. Reference content ---------------------------------------------------------
create table if not exists public.speaking_tasks (
  id bigserial primary key,
  unit integer not null,
  position integer not null,
  kind text not null check (kind in ('sound','phrases','roleplay')),
  cefr text not null default 'A1' check (cefr in ('A0','A1','A2','B1')),
  title text not null,
  title_en text not null,
  situation_en text,
  tip_en text,
  -- roleplay only: { "name": "Bakker Sanne", "voice": "nl-NL-Chirp3-HD-Leda" }
  partner jsonb,
  xp_reward integer not null default 20,
  estimated_minutes integer not null default 5,
  created_at timestamptz not null default now(),
  unique (unit, position)
);

create table if not exists public.speaking_items (
  id bigserial primary key,
  task_id bigint not null references public.speaking_tasks(id) on delete cascade,
  position integer not null,
  -- model   = the learner repeats it (sound / phrase drills)
  -- partner = the other speaker in a role-play (played, not scored)
  -- user    = the learner's line in a role-play (scored)
  role text not null check (role in ('model','partner','user')),
  text_nl text not null,
  text_en text not null,
  cue_en text,
  note_en text,
  focus_sounds text[] not null default '{}',
  voice text,
  audio_url text,
  audio_slow_url text,
  created_at timestamptz not null default now(),
  unique (task_id, position)
);

-- 3. User-scoped ---------------------------------------------------------------
create table if not exists public.user_speaking_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id bigint not null references public.speaking_tasks(id) on delete cascade,
  status text not null default 'locked' check (status in ('locked','available','in_progress','completed')),
  best_score integer,
  attempts integer not null default 0,
  last_attempt_at timestamptz,
  completed_at timestamptz,
  primary key (user_id, task_id)
);

create table if not exists public.user_speaking_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id bigint not null references public.speaking_tasks(id) on delete cascade,
  item_id bigint not null references public.speaking_items(id) on delete cascade,
  scored boolean not null default true,
  pron integer check (pron between 0 and 100),
  accuracy integer check (accuracy between 0 and 100),
  fluency integer check (fluency between 0 and 100),
  completeness integer check (completeness between 0 and 100),
  -- [{ "word": "huis", "accuracy": 54, "errorType": "Mispronunciation" }, …]
  words jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists user_speaking_attempts_user_created_idx
  on public.user_speaking_attempts (user_id, created_at desc);
create index if not exists user_speaking_attempts_task_idx
  on public.user_speaking_attempts (task_id);
create index if not exists user_speaking_attempts_item_idx
  on public.user_speaking_attempts (item_id);
create index if not exists speaking_items_task_idx
  on public.speaking_items (task_id);
create index if not exists user_speaking_progress_task_idx
  on public.user_speaking_progress (task_id);

create table if not exists public.user_speech_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  sessions integer not null default 0,
  primary key (user_id, day)
);

-- 4. RLS -----------------------------------------------------------------------
alter table public.speaking_tasks enable row level security;
alter table public.speaking_items enable row level security;
alter table public.user_speaking_progress enable row level security;
alter table public.user_speaking_attempts enable row level security;
alter table public.user_speech_usage enable row level security;

drop policy if exists "speaking_tasks readable by authenticated" on public.speaking_tasks;
create policy "speaking_tasks readable by authenticated"
  on public.speaking_tasks for select
  to authenticated using (true);

drop policy if exists "speaking_items readable by authenticated" on public.speaking_items;
create policy "speaking_items readable by authenticated"
  on public.speaking_items for select
  to authenticated using (true);

drop policy if exists "own speaking progress" on public.user_speaking_progress;
create policy "own speaking progress"
  on public.user_speaking_progress for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Attempts are an append-only log: read + insert own rows, nothing else.
drop policy if exists "own speaking attempts read" on public.user_speaking_attempts;
create policy "own speaking attempts read"
  on public.user_speaking_attempts for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "own speaking attempts insert" on public.user_speaking_attempts;
create policy "own speaking attempts insert"
  on public.user_speaking_attempts for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Usage is readable by its owner; only claim_speech_session writes it.
drop policy if exists "own speech usage read" on public.user_speech_usage;
create policy "own speech usage read"
  on public.user_speech_usage for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- 5. increment_track_stats: add the 'speaking' branch. Identical to 0007
--    otherwise — same owner check, same bounds.
create or replace function public.increment_track_stats(
  p_user_id uuid, p_track text, p_xp integer, p_completed integer default 1)
  returns void
  language plpgsql
  security definer
  set search_path = public
as $$
begin
  if p_user_id is distinct from auth.uid() then
    raise exception 'not authorised' using errcode = '42501';
  end if;
  if p_xp is null or p_xp < 0 or p_xp > 10000
     or p_completed is null or p_completed < 0 or p_completed > 1 then
    raise exception 'invalid amount' using errcode = '22023';
  end if;

  if p_track = 'writing' then
    update profiles
    set writing_xp_total = writing_xp_total + p_xp,
        writing_completed_count = writing_completed_count + p_completed
    where id = p_user_id;
  elsif p_track = 'listening' then
    update profiles
    set listening_xp_total = listening_xp_total + p_xp,
        listening_completed_count = listening_completed_count + p_completed
    where id = p_user_id;
  elsif p_track = 'speaking' then
    update profiles
    set speaking_xp_total = speaking_xp_total + p_xp,
        speaking_completed_count = speaking_completed_count + p_completed
    where id = p_user_id;
  else
    raise exception 'invalid track' using errcode = '22023';
  end if;
end;
$$;

revoke execute on function public.increment_track_stats(uuid, text, integer, integer) from anon, public;
grant execute on function public.increment_track_stats(uuid, text, integer, integer) to authenticated, service_role;

-- 6. claim_speech_session: called by /api/speech/token before it mints an
--    Azure token. Returns false once the user has used today's allowance.
--    Each token is valid for 10 minutes, so 15/day bounds worst-case usage at
--    ~2.5 h of audio per user per day.
create or replace function public.claim_speech_session(p_user_id uuid)
  returns boolean
  language plpgsql
  security definer
  set search_path = public
as $$
declare
  v_day date := (now() at time zone 'Europe/Amsterdam')::date;
  v_sessions integer;
begin
  if p_user_id is distinct from auth.uid() then
    raise exception 'not authorised' using errcode = '42501';
  end if;

  insert into user_speech_usage (user_id, day, sessions)
  values (p_user_id, v_day, 0)
  on conflict (user_id, day) do nothing;

  update user_speech_usage
  set sessions = sessions + 1
  where user_id = p_user_id and day = v_day and sessions < 15
  returning sessions into v_sessions;

  return v_sessions is not null;
end;
$$;

revoke execute on function public.claim_speech_session(uuid) from anon, public;
grant execute on function public.claim_speech_session(uuid) to authenticated, service_role;

-- 7. Storage bucket for model / partner audio (public read; uploads use the
--    service role from scripts/generate-speaking-audio.ts).
insert into storage.buckets (id, name, public)
values ('speaking-audio', 'speaking-audio', true)
on conflict (id) do update set public = true;

drop policy if exists "speaking-audio public read" on storage.objects;
create policy "speaking-audio public read"
  on storage.objects for select
  to public
  using (bucket_id = 'speaking-audio');

-- 8. Achievements (titles in Dutch like the rest; English in ACHIEVEMENT_TITLES).
insert into public.achievements (key, title, description, icon, xp_reward, condition_json)
select v.key, v.title, v.description, v.icon, v.xp_reward, v.condition_json::jsonb
from (values
  ('eerste_woorden',     'Eerste Woorden',     'Rond je eerste spreekoefening af.',                 '🗣️', 25, '{"track":"speaking","completed":1}'),
  ('spreker',            'Spreker',            'Rond 10 spreekoefeningen af.',                       '🎙️', 50, '{"track":"speaking","completed":10}'),
  ('prater',             'Prater',             'Rond 25 spreekoefeningen af.',                       '💬', 100, '{"track":"speaking","completed":25}'),
  ('klankmeester',       'Klankmeester',       'Rond alle klankoefeningen af.',                      '🎯', 75, '{"track":"speaking","all_sound_drills":true}'),
  ('perfecte_uitspraak', 'Perfecte Uitspraak', 'Haal 95 of hoger op een spreekoefening.',            '⭐', 50, '{"track":"speaking","score":95}')
) as v(key, title, description, icon, xp_reward, condition_json)
where not exists (select 1 from public.achievements a where a.key = v.key);

commit;
