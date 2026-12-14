# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this is

**Parley** (formerly DutchPath; the repo keeps its old name) teaches languages for everyday life — **Korean, Dutch and Spanish** from zero, with more to come — plus a separate **Inburgering** / **Staatsexamen NT2** exam path at **A2** and **B1**, which also holds the Settle (Expat OS) tools. See "Parley: languages and paths" below; the exam-track sections further down still apply to the exam path. Next.js 16 App Router + React 19 on Vercel, Supabase (Postgres + Auth + Storage) as the entire backend. There is no API layer of our own — client components talk to PostgREST directly, and privileged mutations go through `SECURITY DEFINER` RPCs. The single exception is `app/api/speech/token/route.ts` (see Speaking track).

## Commands

```bash
npm run dev            # dev server
npm run build          # production build — the only real typecheck (tsconfig is noEmit)
npm run lint           # eslint (flat config, next/core-web-vitals + next/typescript)
npx tsc --noEmit       # typecheck without a full build
```

There is **no test runner** in this project. Verification is `npm run build` + `npm run lint` + manually exercising the affected track.

`npm run lint` is **not clean on `main`** — it reports ~51 pre-existing problems, overwhelmingly `@typescript-eslint/no-explicit-any` (the Supabase generated types are routinely cast through `as any` at write sites) plus a few React Compiler `react-hooks/*` findings. Compare against the baseline rather than assuming a fresh error is yours.

### Content seeding

Seed scripts write reference content with the **service-role key** and are run manually, never at build/deploy time. They do **not** load `.env.local` themselves — inject env explicitly:

```bash
node --env-file=.env.local --import tsx scripts/seed-b1-lessons.ts
GOOGLE_APPLICATION_CREDENTIALS=./gcp-key.json \
  node --env-file=.env.local --import tsx scripts/generate-listening-audio.ts [--force]
```

`npm run seed:*` / `npm run generate:*` are the same scripts via `tsx`, but only work if the env vars are already exported. Audio generation additionally needs `ffmpeg`/`ffprobe` on PATH (`brew install ffmpeg`); it discovers Homebrew paths itself, or honours `FFMPEG_PATH`/`FFPROBE_PATH`.

Env vars in use: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server/scripts only), `GOOGLE_APPLICATION_CREDENTIALS`, `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION` (server only, optional: speaking falls back to free browser feedback when unset).

Migrations in `supabase/migrations/` are applied via the Supabase MCP tools or dashboard — there is no local Supabase CLI stack.

## Architecture

### Auth and the request hot path

This is the most load-bearing convention in the codebase, and it was arrived at to fix real timeouts and pool exhaustion. Do not undo it.

- [proxy.ts](proxy.ts) is Next 16's renamed middleware. It is the **only** place that refreshes the session cookie, does so best-effort with a 2s timeout, and skips router-prefetch requests. It never enforces auth.
- Pages authenticate with `getClaims()` / `getProfile()` from [lib/supabase/server.ts](lib/supabase/server.ts), which verify the JWT **locally** (ES256) — no round-trip to the Auth server. `getUser()` exists but is the slow path; prefer the other two.
- All three are wrapped in React `cache()`, so the `(app)` layout and the page share one fetch per request.
- Every page fans its queries out in a single `Promise.all` wave rather than awaiting serially. Follow this when adding queries.
- The profile is fetched server-side and pushed into the Zustand store by [components/profile-hydrator.tsx](components/profile-hydrator.tsx). Client components read `useAppStore(s => s.profile)`; they must not re-fetch it.

### Reference content is cached, user progress is not

[lib/supabase/reference.ts](lib/supabase/reference.ts) reads the immutable per-level tables (`lessons`, `vocabulary_cards`, `writing_tasks`, `listening_tasks`) and the un-levelled speaking curriculum (`speaking_tasks` + `speaking_items`) through `unstable_cache` with a 1-hour revalidate. Because a cache scope cannot read `cookies()`, it uses the **service-role key** and bypasses RLS — safe only because these are fixed SELECTs on non-sensitive shared content, in a server-only module. Never import it from a client component, and never widen it to user-scoped tables.

The pattern in every track page: fetch cached reference content + the user's own progress rows in parallel, merge in the server component, hand a merged array to the `*-client.tsx`.

### Writes go through RPCs, not table updates

Migration `0006_security_hardening.sql` revoked table-wide UPDATE on `profiles` and pinned every `SECURITY DEFINER` function to `p_user_id = auth.uid()` with bounded amounts. Consequences for any new code:

- XP, streaks and daily activity: `increment_xp`, `increment_streak`, `check_and_update_streak`, `upsert_daily_activity`.
- Per-track counters (`writing_xp_total`, `listening_completed_count`, …): `increment_track_stats` (added in `0007` precisely because direct updates started failing silently).
- Direct `.update()` on `profiles` is only granted for user-editable preference columns (username, level, goals, exam dates, completion flags). A direct write to `role`/`xp_total`/counters **will fail**, and unchecked errors here are how the counters broke before.

The completion flow is duplicated across [lesson-player.tsx](app/(app)/lessons/[id]/lesson-player.tsx), [writing-editor.tsx](app/(app)/writing/[id]/writing-editor.tsx), [listening-player.tsx](app/(app)/listening/[id]/listening-player.tsx) and the two exam runners. It always runs in this order: upsert progress row → unlock the next item → parallel RPC wave → `checkAndUnlockAchievements()` → award bonus XP for anything unlocked. Mirror it exactly when adding a track.

### Progression / unlocking

Two different mechanisms, deliberately:

- **Lessons** chain in the database via `lessons.unlock_after_lesson_id`; the player upserts the next lesson's progress row to `available`.
- **Writing and listening** compute availability positionally in the server component: task *n* is available if task *n−1* is completed, first is always available. No DB chain is consulted.

### A2 / B1 duality

`profiles.current_level` switches the whole app, and every track carries a *parallel set* of columns: `exam_target_date`/`b1_exam_target_date`, `exam_completed`/`b1_exam_completed`, and the same for writing and listening. Any page reading a completion flag or exam date must branch on level — see [app/(app)/writing/page.tsx](app/(app)/writing/page.tsx) for the canonical shape. Completing a track's exam hides it from both navs and redirects its routes to `/dashboard`. KNM is A2-only.

### Achievements

[lib/achievements.ts](lib/achievements.ts) re-evaluates *every* achievement after any completion, from a single parallel read of the user's progress tables, then upserts newly-unlocked rows and returns them for toasts. It is called client-side with the user's own Supabase client. Rows live in the `achievements` table; adding one means seeding the row **and** extending both the unlock logic here and `ACHIEVEMENT_TITLES` (below).

### KNM

Uniquely, KNM has no database tables — its ~40-question bank and two mock exams live in [app/(app)/knm/knm-data.ts](app/(app)/knm/knm-data.ts) and progress is client-local.

## UI conventions

- **Styling is inline `style={{}}` objects driven by `getColors(isDark)` from [lib/use-theme.ts](lib/use-theme.ts)**, not Tailwind utility classes — Tailwind is loaded but used only for a few layout/responsive escapes (`md:hidden`, spacing). Each page declares its own local `const font = { headline: "'Plus Jakarta Sans'…", body: "'Noto Serif'…" }`. Colour tokens are duplicated as CSS variables in [app/globals.css](app/globals.css) for the light/dark `:root`/`.dark` blocks; keep the two in sync. [DESIGN.md](DESIGN.md) is the full MD3-derived design system.
- Dark mode is a `dark` class on `<html>`, set pre-paint by an inline script in [app/layout.tsx](app/layout.tsx) and persisted to `localStorage` (`theme` = `light` | `dark`, absent = Auto). `useTheme()` reads that class through one shared `useSyncExternalStore` subscription, so mounted chrome (top bar, tab bar) follows a switch at once; `useThemeMode()` drives the Light / Dark / Auto control on You. Never keep theme in component state.
- `html, body` use `overflow-x: clip`, not `hidden`: `hidden` makes `<body>` a scroll container and silently breaks every `position: sticky` bar.
- Icons are the self-hosted **Material Symbols** font (`<span className="mso">icon_name</span>`), subset into `public/fonts/`. `lucide-react` is present but used in one place only — prefer `mso`.
  - **Any icon name the shipped subset doesn't contain renders as its literal name** (e.g. "graphic_eq" as text).
  - After adding an icon, run `python3 scripts/subset-material-symbols.py` (needs `fonttools brotli`). It rebuilds the subset from `scripts/assets/`, then stamps `?v=<content hash>` onto the font URL in `app/globals.css` and `app/layout.tsx`.
  - The stamp is what gets the new font past the service worker's cache-first `/fonts/` cache on the very first load, so don't hand-edit or drop it. No `sw.js` bump is needed for the font.
  - `--stamp-only` re-stamps without `fontTools`.
  - The rebuild has been missed three times (Settle, the redesign, Speaking).
- Animations are CSS classes (`fm-fade-up`, `fm-rise`, `tap-shrink`, …) that replaced framer-motion. Don't reintroduce a motion library.
- All dates/streaks use Amsterdam time via `getAmsterdamDate()` / `getAmsterdamHour()` in [lib/utils.ts](lib/utils.ts), matching the Postgres functions' `Europe/Amsterdam` casts.
- Vocabulary scheduling is SM-2 (`calculateNextReview` in [lib/utils.ts](lib/utils.ts)); a card is "mastered" at an interval ≥ 21 days.

## UI Language

The profile page UI must be entirely in English. The app teaches Dutch, but all interface labels, buttons, section headers, and status text should be English. Both navs (desktop `TopNav`, mobile tab bar) are English and share `TABS` / `ownerFor` from `components/nav/mobile-nav.tsx`.

Achievement titles come from the Supabase `achievements` table (stored in Dutch). The `ACHIEVEMENT_TITLES` map in [app/(app)/profile/profile-client.tsx](app/(app)/profile/profile-client.tsx) translates them by `key` — update this map if new achievements are added.

## Text-to-Speech

All listening audio uses Google Cloud TTS **Chirp3-HD** voices (the speaking track is the one exception: see below) (Dutch: `nl-NL-Chirp3-HD-Charon` (male), `nl-NL-Chirp3-HD-Kore` (female A), `nl-NL-Chirp3-HD-Leda` (female B)). Do not introduce Wavenet, Neural2, or Standard voices in new seed scripts or audio generation paths. Chirp3-HD rejects SSML and the `pitch` parameter — [scripts/generate-listening-audio.ts](scripts/generate-listening-audio.ts) already handles this; preserve that behavior.

Audio is synthesized per row, dialogues concatenated turn-by-turn with ffmpeg, uploaded to the `listening-audio` Storage bucket at `{level}/week-{n}/{id}.mp3` with a 1-year cache header, and the public URL written back to the row. Rows with a non-null `audio_url` are skipped unless `--force`.

### Course clips

The language courses (`lib/courses/*`) are pre-rendered too, because Safari often lacks or won't report a device voice. [scripts/generate-course-audio.ts](scripts/generate-course-audio.ts) makes one Chirp3-HD MP3 (`{nl,es,ko}-…-Chirp3-HD-Kore`, rate 0.95) per word, phrase, sentence tile, Korean spelling syllable and Hangul sample, uploads it to the public `course-audio` bucket at `{lang}/{key}.mp3` (1-year cache), and writes `{lang}/manifest.json` (5-minute cache). `key` hashes the voice, the rate and the text ([lib/speech/clips.ts](lib/speech/clips.ts), shared with the browser), so a new voice never collides with cached files. It only makes clips missing from the manifest; `--dry-run` counts characters. **Re-run it after adding course content**: a text without a clip falls back to the device voice. The whole course is ~35k characters, inside Google's free 1M a month, but the API refuses calls unless billing is enabled on the GCP project.

`speak()` in `lib/speech/voice.ts` plays a clip through one shared `<audio>` element when the manifest has the text (slow = lower `playbackRate`), else uses speechSynthesis. `warmVoices()` loads the manifest, `voiceStatus()` counts clips as a voice, and `primeSpeech()` unlocks the element with a silent clip inside the tap. Callers need no changes.

## PWA

[public/sw.js](public/sw.js) is hand-written and deliberately minimal: cache-first for `/_next/static/` and `/fonts/`, network-first for navigations with an `/offline.html` fallback, everything else (RSC payloads, Supabase, audio) untouched. **Bump `VERSION` in it when replacing a non-hashed asset under `/public`.** `next.config.ts` exists solely to send no-store headers for `/sw.js`.

## Git

`main` is the default branch; feature work lands on `dev` and is merged in. Commit messages follow `type(scope): summary`.

## Parley: languages and paths

- **Registry**: `lib/languages.ts` lists every language (code, names, BCP-47 speech tag, font stack, tint for light/dark, typing rules, romanisation cut-off). A *path* is a language code or `"exam"`. Adding a language = one registry entry + one course file in `lib/courses/` registered in `lib/courses/index.ts`. **No migration**: progress tables are keyed by the code string.
- **Courses** live in code (`lib/courses/{ko,nl,es}.ts`, built by `buildCourse`). Keys are positional (`u1-l1`) and words are keyed by `wordKey()` (NFC, lower-cased text): **append** lessons and units, never reorder, and fix a word's text sparingly. Spanish is adapted from `lib/spanish/course.ts` with identical keys. Dutch has 50 units (zero → B1): units 1–6 in `nl.ts`, 7–28 and 29–50 in `nl-units-*.ts`, concatenated in that order.
- **Engine**: `lib/courses/exercises.ts` (pure) builds lessons, reviews and skill drills (listen/speak/read/write) for any language; languages with `typing.enabled = false` (Korean) get syllable-tile spelling instead of typing. `components/course/exercise-session.tsx` runs a session (no Supabase client).
- **Tables (0014, additive)**: `user_paths` (paths followed + per-path stats; learners may insert/delete/reorder, stats only via `record_course_activity`), `user_course_progress`, `user_course_words` (SM-2), `profiles.active_path`. Completion order mirrors the other tracks: progress row → words into review queue → `increment_xp` / `increment_streak` / `upsert_daily_activity` / `record_course_activity` in one wave → achievements (Spanish only so far, read from `user_course_progress where lang='es'`).
- **Old Spanish tables** (`user_spanish_*`) are untouched and mirrored into the shared tables by triggers while `main` still runs the old track. Drop the triggers in a later migration once `dev` is merged.
- **Lessons** are capped at `LESSON_MAX` (14) items. **Test out**: the unit you're in shows "Too easy? Test out" → `/learn/[lang]/test/[unit]` (`buildUnitTest`, 10 questions, pass 8, no retries). A pass marks the unit's remaining lessons completed, adds their words to review, and gives 20 XP; only the current unit can be tested, so skipping is gradual.
- **Routes**: `/dashboard` (Today), `/learn` → active path, `/learn/[lang]` (path map), `/learn/[lang]/[key]`, `/review`, `/drill/[skill]`, `/learn/ko/hangul`, `/practice`, `/exam` (Inburgering hub + Settle), `/paths` (pick paths; also the last onboarding step). `/spanish/*` redirects to `/learn/es/*`. Old `learn-client.tsx`, `dashboard-client.tsx` and `lib/spanish/*` UI files are kept but unused.
- **Design**: iOS-style tokens in `lib/use-theme.ts` (mirrored in `app/globals.css`). `font.headline` = system UI face, `font.body` = SF Pro Rounded / bundled Nunito. `coFill` is the brand blue that carries white text in dark mode. New screens use the inline SVG `Icon` set (`components/ui/icon.tsx`), not Material Symbols, so they need no font-subset rebuild. Tab bar: Today · Learn · Practice · You.

## Settle track (Expat OS)

A second product surface alongside the exam tracks: Netherlands
admin (arrival stack, 30% ruling, healthcare, residency).

- Lives under `app/(app)/settle/`. Never inside a level-branched track.
- Tables are prefixed `settle_` in `public`. Do NOT create a new
  Postgres schema — PostgREST only exposes configured schemas.
- Regulatory rules are DATA, never hardcoded branches. A rule row
  carries trigger conditions, deadline offsets, and
  `effective_from` / `effective_to`.
- Rules are immutable reference content: read them through the
  `unstable_cache` readers in `lib/settle/rules.ts`
  (`getActiveRules`, `getActiveRuleSteps` — same service-role pattern
  as `lib/supabase/reference.ts`). User-scoped settle tables are NEVER
  read that way.
- Tables: reference `settle_rules` (with `depends_on`, the checklist
  ordering) and `settle_rule_steps`; user-scoped `settle_profile`,
  `settle_timeline_items` (with `completed_steps`),
  `settle_ruling_checks`, `settle_documents`.
- Tools ship twice: a public page in `app/(marketing)/` and an in-app
  page in `app/(app)/settle/`, sharing one `components/settle/`
  component that imports no Supabase client. In-app tools are listed
  in `TOOLS` in `settle-client.tsx`; a new public page also needs
  `app/robots.ts` (allow), `app/sitemap.ts` and the marketing
  header/footer.
- Budget-year figures live in versioned tables with a `*_VERIFIED_ON`
  date and an annual-review TODO: `RULING_YEARS` (`ruling-30.ts`),
  `TAX_YEARS` (`net-pay.ts`), `LRS_RULES` (`transfer-data.ts`). An
  unpublished year is absent or null, never copied forward.
- The only third-party fetch is the ECB EUR/INR rate via Frankfurter
  in `lib/settle/transfers.ts`: server-only, fetch-cached for an hour
  (tag `fx-rates`), 3s timeout, `null` on any failure. No provider
  quote feeds — Wise's terms forbid commercial use of its API data
  without written permission, so the comparer ranks user-typed quotes.
- No LLM calls anywhere in eligibility or deadline logic.
  Deterministic functions only.
- Nothing here is legal, tax or immigration advice. Every surface
  renders a disclaimer component.
- Settle progress does NOT award XP, streaks or achievements.
  Do not touch `increment_xp`, `increment_streak`, or
  `checkAndUnlockAchievements`.
- Not level-branched. Ignore `current_level` entirely.

## Speaking track (Spreken)

Everyday spoken Dutch + accent coaching, under `app/(app)/speaking/`.

- **Not level-branched and never hidden.** One curriculum ordered by `(unit, position)`; `cefr` is a display label. Speaking pages read neither `current_level` nor any `*_exam_completed` flag — it's the track that outlives the exams.
- Tables (migration `0012_speaking.sql`): reference `speaking_tasks` (`kind` = `sound` | `phrases` | `roleplay`) and `speaking_items` (`role` = `model` | `partner` | `user`; only non-partner items are scored); user-scoped `user_speaking_progress`, append-only `user_speaking_attempts` (scores + per-word results, **no audio**), and `user_speech_usage`. Read the curriculum through `getSpeakingCurriculum()` in `lib/supabase/reference.ts`.
- Availability is positional, like writing/listening. Completion mirrors the standard flow with `increment_track_stats(p_track => 'speaking')`, and XP is `xp_reward × max(score, 50)%`.
- **Zero-cost by default.** The owner chose not to pay for speech services, so the default stack uses only what's built into the browser. Paid engines are optional upgrades that switch on by configuration. Don't make them required.
- **Feedback engine**, picked per attempt in `components/speaking/pronunciation-recorder.tsx`, first available wins:
  1. **Azure** Pronunciation Assessment (`lib/speech/assess.ts`), only when `AZURE_SPEECH_KEY` is set. Real per-word sound accuracy. The browser gets a 10-minute token from `POST /api/speech/token`, the app's only route handler, which exists so the key never reaches the client. `claim_speech_session` caps mints at 15/day per user (Amsterdam date).
  2. **Browser** speech recognition (`lib/speech/browser.ts`, Web Speech API, nl-NL; Chrome/Edge/Safari). Free, and the default. A word is "understood" (100) or not (0); the score is the share understood. It's generous, because recognisers use context. `lib/speech/match.ts` aligns what was heard with the reference: exact match after normalisation (minimal pairs must fail), digits match number words, split compounds are re-joined. On phones and in Safari (`recognizerNeedsMicAlone()`) the recogniser runs without a parallel recording, since they fight over the mic; that also keeps `start()` inside the tap. Interim results are on, and the latest interim transcript is scored when Safari never marks one final. All speaking playback (model, slow, partner, "play mine") goes through `playAudio()`, the one shared `<audio>` element in `lib/speech/voice.ts` that `primeSpeech()` unlocks, never a per-item `new Audio()`. iOS only lets a tap-started element play later. The recorder sets `setAudioSession("play-and-record")` before capture and `"playback"` after it: iOS otherwise stays in call mode, and later audio is silent or plays from the earpiece. Chromium forks (Arc, Brave, Opera, Vivaldi) expose the API but have no speech service. Their `network` error maps to `speech_service`, which switches browser feedback off for the page with an explanation. Brave and Opera are detected up front.
  3. **Self-compare**: record and play back against the native audio (Firefox, mic-less cases, declined consent, any engine failure). Practice is never blocked.
- **Native audio** is the device's own Dutch voice (`lib/speech/voice.ts`, speechSynthesis, normal 0.95 / slow 0.7) whenever an item's `audio_url` is null, which is the default. `scripts/generate-speaking-audio.ts` can pre-render Chirp3-HD files into the public `speaking-audio` bucket, but it needs GCP billing enabled, so it hasn't been run. iOS only allows speech from a tap, so the player primes it in the Start handler.
- Nothing audio-related is stored: no recordings, no uploads. Only scores and per-word results go into `user_speaking_attempts`. Each engine asks for consent once (localStorage `dp-speech-consent`), naming where the audio goes.
- `components/speaking/pronunciation-recorder.tsx` imports no Supabase client.
- "Tricky sounds" come from spelling-based detection in `lib/speech/sounds.ts` (shared with the seed script) applied to per-word results from either engine. No phoneme alphabet is relied on.
- Content: `scripts/seed-speaking.ts` (idempotent on `(unit, position)`; seeded 2026-11-29: 30 tasks, 200 items). TTS/ffmpeg helpers live in `scripts/lib/tts.ts`, shared with the listening generator.
- Achievements: `eerste_woorden`, `spreker`, `prater`, `klankmeester`, `perfecte_uitspraak`.
- The speech layer is language-aware: `speak`/`warmVoices`/`voiceStatus` in `lib/speech/voice.ts`, `recognizeInBrowser`, `assessPronunciation`, `scoreAgainstReference` and `PronunciationRecorder` all take a `lang` that defaults to Dutch. `speakDutch`/`warmDutchVoices`/`dutchVoiceStatus` remain as shorthands.

## Spanish track (Español) — superseded

Now served by the shared course engine at `/learn/es` (see Parley above); `/spanish/*` redirects there. The notes below describe the original track, whose files and tables remain for reference and for `main`.

A beginner (A1) Spanish course in Spain Spanish, under `app/(app)/spanish/`, for learners who want a second language alongside Dutch.

- **Not level-branched and never hidden**, like Speaking. It's listed in its own "Another language" section of the Learn hub and does **not** count toward the hub's overall Dutch percentage. The home feed shows it only once the user has finished a Spanish lesson.
- **Content lives in code** (`lib/spanish/course.ts`), like KNM's bank: 6 units, 25 lessons, each with words, phrases and a tip. No reference tables, no seed step, no pre-rendered audio. All audio is the pre-rendered course clips, else the device's Spanish voice (`lang: "es-ES"`), and speaking uses the same free browser-first engine chain as Speaking.
- Stored keys come from that file: lesson `key` (`"u1-l1"`, positional) and `wordKey(word)` (the lower-cased Spanish text). **Renaming a word's `es` or reordering lessons orphans users' rows**, so append new lessons and units at the end and fix typos sparingly.
- `lib/spanish/exercises.ts` is pure: it generates sessions (intro, choose, listen, build, type, match, speak) and checks answers. Typed answers forgive missing accents, articles and one-letter typos, with a note. Sessions are generated in the Start handler, never during render.
- `components/spanish/exercise-session.tsx` runs a session and imports no Supabase client. A wrong graded answer is re-queued (at most twice), but only the first try counts.
- Tables (migration `0013_spanish.sql`, user-scoped only): `user_spanish_progress` (one row per finished lesson) and `user_spanish_words` (SM-2 state via `calculateNextReview`; mastered at ≥ 21 days). Finishing a lesson adds its words with `ignoreDuplicates`, first due tomorrow. `/spanish/review` reschedules due words (right first time = ok, wrong = hard).
- Availability is positional. Completion mirrors the standard flow with `increment_track_stats(p_track => 'spanish')`: a lesson passes `p_completed 1` and `p_lessons 1`, a review passes `p_completed 0` and `p_words n`. Lesson XP is `xp_reward × max(score, 50)%`, plus 5 for a perfect lesson; review XP is 1 per word, plus 5 if none was missed.
- Achievements: `spaans_eerste_les`, `spaans_unidad`, `spaans_tien`, `spaans_a1`. The lesson player passes `spanishUnitKeys`/`spanishTotal` in the achievement context so `lib/achievements.ts` needn't import the course.

