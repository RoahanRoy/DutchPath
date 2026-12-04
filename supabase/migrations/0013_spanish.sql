-- 0013_spanish.sql
--
-- Applied 2026-12-04 via the Supabase MCP as `0013_spanish`, without the
-- `drop policy if exists` lines (no-ops on the new tables; the connector
-- declines them) or begin/commit.
--
-- Spanish (Español) track: a beginner Spanish course alongside the Dutch exam
-- tracks. Like Speaking it is NOT level-branched and never hidden.
--
-- The course content lives in code (lib/spanish/course.ts), the same way the
-- KNM question bank does, so there are no reference tables here: only the
-- learner's own rows, keyed by the stable strings that file defines.
--
--   user_spanish_progress  one row per finished lesson ("u1-l1")
--   user_spanish_words     SM-2 review state per learned word (its Spanish text)
--
-- Completion mirrors the other tracks: XP, streak and daily activity through
-- the existing RPCs, and the per-track counters through increment_track_stats
-- (new 'spanish' branch below).

begin;

-- 1. Profile counters (written only by increment_track_stats, deliberately
--    NOT added to the 0006 column-level UPDATE grant).
alter table public.profiles
  add column if not exists spanish_xp_total integer not null default 0,
  add column if not exists spanish_completed_count integer not null default 0;

-- 2. User-scoped tables -------------------------------------------------------
create table if not exists public.user_spanish_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_key text not null check (lesson_key ~ '^u[0-9]{1,3}-l[0-9]{1,3}$'),
  status text not null default 'completed' check (status in ('in_progress','completed')),
  best_score integer check (best_score between 0 and 100),
  attempts integer not null default 0,
  last_attempt_at timestamptz,
  completed_at timestamptz,
  primary key (user_id, lesson_key)
);

create table if not exists public.user_spanish_words (
  user_id uuid not null references auth.users(id) on delete cascade,
  word_key text not null check (char_length(word_key) between 1 and 80),
  status text not null default 'learning' check (status in ('learning','reviewing','mastered')),
  ease_factor real not null default 2.5 check (ease_factor between 1.3 and 5),
  interval_days integer not null default 0 check (interval_days between 0 and 3650),
  repetitions integer not null default 0,
  next_review_at timestamptz not null default now(),
  correct_count integer not null default 0,
  incorrect_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, word_key)
);

-- The review queue: "my words due before now, soonest first".
create index if not exists user_spanish_words_due_idx
  on public.user_spanish_words (user_id, next_review_at);

-- 3. RLS ------------------------------------------------------------------------
alter table public.user_spanish_progress enable row level security;
alter table public.user_spanish_words enable row level security;

drop policy if exists "own spanish progress" on public.user_spanish_progress;
create policy "own spanish progress"
  on public.user_spanish_progress for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own spanish words" on public.user_spanish_words;
create policy "own spanish words"
  on public.user_spanish_words for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4. increment_track_stats: add the 'spanish' branch. Identical to 0012
--    otherwise: same owner check, same bounds.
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
  elsif p_track = 'spanish' then
    update profiles
    set spanish_xp_total = spanish_xp_total + p_xp,
        spanish_completed_count = spanish_completed_count + p_completed
    where id = p_user_id;
  else
    raise exception 'invalid track' using errcode = '22023';
  end if;
end;
$$;

revoke execute on function public.increment_track_stats(uuid, text, integer, integer) from anon, public;
grant execute on function public.increment_track_stats(uuid, text, integer, integer) to authenticated, service_role;

-- 5. Achievements (titles in Dutch like the rest; English in ACHIEVEMENT_TITLES).
insert into public.achievements (key, title, description, icon, xp_reward, condition_json)
select v.key, v.title, v.description, v.icon, v.xp_reward, v.condition_json::jsonb
from (values
  ('spaans_eerste_les', '¡Hola!',          'Rond je eerste Spaanse les af.',         '👋', 25,  '{"track":"spanish","completed":1}'),
  ('spaans_unidad',     'Unidad Voltooid', 'Rond een hele Spaanse unit af.',         '📗', 50,  '{"track":"spanish","unit_complete":true}'),
  ('spaans_tien',       'Tien Lecciones',  'Rond 10 Spaanse lessen af.',             '🎉', 75,  '{"track":"spanish","completed":10}'),
  ('spaans_a1',         'Spaans A1',       'Rond de hele Spaanse beginnerscursus af.', '🏆', 150, '{"track":"spanish","all_lessons":true}')
) as v(key, title, description, icon, xp_reward, condition_json)
where not exists (select 1 from public.achievements a where a.key = v.key);

commit;
