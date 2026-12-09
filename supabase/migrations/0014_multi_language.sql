-- 0014_multi_language.sql
--
-- Applied 2026-12-09 via the Supabase MCP as `0014_multi_language`, without
-- begin/commit or the `drop trigger if exists` lines (no-ops on new triggers).
-- Checked after: 13 profiles on the exam path, 51 lesson-progress rows intact.
--
-- Parley: one set of progress tables for every language course, so adding a
-- language needs no migration. Purely additive: no existing table, column or
-- row is changed or removed, so every learner keeps all their history.
--
--   user_paths            the paths a learner follows ('ko', 'nl', 'es',
--                         'exam', …) with per-path stats
--   user_course_progress  one row per finished lesson, per language
--   user_course_words     SM-2 review state per word, per language
--   profiles.active_path  the path the app opens on
--
-- Spanish history is copied from user_spanish_* (which stay as they are).
-- While the old app is still live on `main`, triggers copy every new write
-- to those tables across, so nothing is lost before the switch.
--
-- Writes to stats go through record_course_activity (SECURITY DEFINER,
-- owner-pinned, bounded), like the 0006 / 0007 RPCs.

begin;

-- 1. Tables -------------------------------------------------------------------
create table if not exists public.user_paths (
  user_id uuid not null references auth.users(id) on delete cascade,
  path text not null check (path ~ '^[a-z]{2,12}$'),
  position smallint not null default 0 check (position between 0 and 99),
  xp_total integer not null default 0 check (xp_total >= 0),
  lessons_completed integer not null default 0 check (lessons_completed >= 0),
  words_reviewed integer not null default 0 check (words_reviewed >= 0),
  added_at timestamptz not null default now(),
  last_active_at timestamptz,
  primary key (user_id, path)
);

create table if not exists public.user_course_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lang text not null check (lang ~ '^[a-z]{2,3}$'),
  lesson_key text not null check (lesson_key ~ '^u[0-9]{1,3}-l[0-9]{1,3}$'),
  status text not null default 'completed' check (status in ('in_progress','completed')),
  best_score integer check (best_score between 0 and 100),
  attempts integer not null default 0,
  last_attempt_at timestamptz,
  completed_at timestamptz,
  primary key (user_id, lang, lesson_key)
);

create table if not exists public.user_course_words (
  user_id uuid not null references auth.users(id) on delete cascade,
  lang text not null check (lang ~ '^[a-z]{2,3}$'),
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
  primary key (user_id, lang, word_key)
);

-- The review queue: "my words in this language due before now, soonest first".
create index if not exists user_course_words_due_idx
  on public.user_course_words (user_id, lang, next_review_at);

alter table public.profiles
  add column if not exists active_path text
  check (active_path is null or active_path ~ '^[a-z]{2,12}$');

-- 2. RLS and grants -------------------------------------------------------------
alter table public.user_paths enable row level security;
alter table public.user_course_progress enable row level security;
alter table public.user_course_words enable row level security;

create policy "own course progress"
  on public.user_course_progress for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own course words"
  on public.user_course_words for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Paths: learners add, reorder and drop their own; stats only via the RPC.
create policy "own paths read"
  on public.user_paths for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own paths add"
  on public.user_paths for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "own paths reorder"
  on public.user_paths for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "own paths drop"
  on public.user_paths for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke insert, update on public.user_paths from authenticated, anon;
grant select, delete on public.user_paths to authenticated;
grant insert (user_id, path, position) on public.user_paths to authenticated;
grant update (position) on public.user_paths to authenticated;

-- The path the app opens on is a preference, like current_level.
grant update (active_path) on public.profiles to authenticated;

-- 3. record_course_activity -----------------------------------------------------
-- Per-path stats after a lesson or a review. For Spanish it also keeps the
-- older profiles.spanish_* counters moving, which achievements still read.
create or replace function public.record_course_activity(
  p_user_id uuid, p_path text, p_xp integer, p_lessons integer default 0, p_words integer default 0)
  returns void
  language plpgsql
  security definer
  set search_path = public
as $$
begin
  if p_user_id is distinct from auth.uid() then
    raise exception 'not authorised' using errcode = '42501';
  end if;
  if p_path is null or p_path !~ '^[a-z]{2,12}$'
     or p_xp is null or p_xp < 0 or p_xp > 10000
     or p_lessons is null or p_lessons < 0 or p_lessons > 1
     or p_words is null or p_words < 0 or p_words > 500 then
    raise exception 'invalid amount' using errcode = '22023';
  end if;

  insert into user_paths as up (user_id, path, xp_total, lessons_completed, words_reviewed, last_active_at)
  values (p_user_id, p_path, p_xp, p_lessons, p_words, now())
  on conflict (user_id, path) do update
    set xp_total = up.xp_total + excluded.xp_total,
        lessons_completed = up.lessons_completed + excluded.lessons_completed,
        words_reviewed = up.words_reviewed + excluded.words_reviewed,
        last_active_at = now();

  if p_path = 'es' then
    update profiles
    set spanish_xp_total = spanish_xp_total + p_xp,
        spanish_completed_count = spanish_completed_count + p_lessons
    where id = p_user_id;
  end if;
end;
$$;

revoke execute on function public.record_course_activity(uuid, text, integer, integer, integer) from anon, public;
grant execute on function public.record_course_activity(uuid, text, integer, integer, integer) to authenticated, service_role;

-- 4. Copy existing Spanish history (the originals stay untouched) -------------
insert into public.user_course_progress
  (user_id, lang, lesson_key, status, best_score, attempts, last_attempt_at, completed_at)
select user_id, 'es', lesson_key, status, best_score, attempts, last_attempt_at, completed_at
from public.user_spanish_progress
on conflict do nothing;

insert into public.user_course_words
  (user_id, lang, word_key, status, ease_factor, interval_days, repetitions, next_review_at,
   correct_count, incorrect_count, created_at, updated_at)
select user_id, 'es', word_key, status, ease_factor, interval_days, repetitions, next_review_at,
       correct_count, incorrect_count, created_at, updated_at
from public.user_spanish_words
on conflict do nothing;

-- Every existing learner joined for the Inburgering exam: they keep that path
-- and open on it. Anyone who started Spanish keeps that path too.
insert into public.user_paths (user_id, path, position, added_at)
select id, 'exam', 0, coalesce(created_at, now()) from public.profiles
on conflict do nothing;

insert into public.user_paths (user_id, path, position, xp_total, lessons_completed)
select p.id, 'es', 1, p.spanish_xp_total, p.spanish_completed_count
from public.profiles p
where p.spanish_completed_count > 0
   or exists (select 1 from public.user_spanish_progress s where s.user_id = p.id)
on conflict do nothing;

update public.profiles set active_path = 'exam' where active_path is null;

-- 5. Transition: mirror writes the old Spanish track still makes ------------
create or replace function public.mirror_spanish_progress()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
as $$
begin
  insert into user_course_progress as cp
    (user_id, lang, lesson_key, status, best_score, attempts, last_attempt_at, completed_at)
  values (new.user_id, 'es', new.lesson_key, new.status, new.best_score, new.attempts,
          new.last_attempt_at, new.completed_at)
  on conflict (user_id, lang, lesson_key) do update
    set status = case when cp.status = 'completed' then 'completed' else excluded.status end,
        best_score = greatest(cp.best_score, excluded.best_score),
        attempts = greatest(cp.attempts, excluded.attempts),
        last_attempt_at = greatest(cp.last_attempt_at, excluded.last_attempt_at),
        completed_at = coalesce(cp.completed_at, excluded.completed_at);
  insert into user_paths (user_id, path, position) values (new.user_id, 'es', 1)
  on conflict do nothing;
  return new;
end;
$$;

create or replace function public.mirror_spanish_words()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
as $$
begin
  insert into user_course_words as cw
    (user_id, lang, word_key, status, ease_factor, interval_days, repetitions, next_review_at,
     correct_count, incorrect_count, created_at, updated_at)
  values (new.user_id, 'es', new.word_key, new.status, new.ease_factor, new.interval_days,
          new.repetitions, new.next_review_at, new.correct_count, new.incorrect_count,
          new.created_at, new.updated_at)
  on conflict (user_id, lang, word_key) do update
    set status = excluded.status, ease_factor = excluded.ease_factor,
        interval_days = excluded.interval_days, repetitions = excluded.repetitions,
        next_review_at = excluded.next_review_at, correct_count = excluded.correct_count,
        incorrect_count = excluded.incorrect_count, updated_at = excluded.updated_at
    where cw.updated_at <= excluded.updated_at;
  return new;
end;
$$;

revoke execute on function public.mirror_spanish_progress() from anon, authenticated, public;
revoke execute on function public.mirror_spanish_words() from anon, authenticated, public;

drop trigger if exists mirror_spanish_progress on public.user_spanish_progress;
create trigger mirror_spanish_progress
  after insert or update on public.user_spanish_progress
  for each row execute function public.mirror_spanish_progress();

drop trigger if exists mirror_spanish_words on public.user_spanish_words;
create trigger mirror_spanish_words
  after insert or update on public.user_spanish_words
  for each row execute function public.mirror_spanish_words();

commit;
