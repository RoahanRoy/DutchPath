import type { LanguageDef } from "@/lib/languages";
import { wordKey } from "./build";
import type { CourseLesson, CoursePhrase, CourseWord, Pool } from "./types";

/**
 * Exercise generation and answer checking for every language course.
 * Generalised from the original Spanish track (`lib/spanish/exercises.ts`).
 * Pure (no React, no Supabase); the randomness source is injectable so a
 * session can be generated in an event handler, never during render.
 *
 * Exercise kinds:
 *   intro   new-word card                                (ungraded)
 *   choose  pick the meaning: target→en or en→target     (graded)
 *   listen  hear the word, pick what was said            (graded; needs a device voice)
 *   build   tap tiles into the sentence, or spell a word (graded)
 *   type    type the word for an English prompt          (graded; tolerant; Latin scripts)
 *   match   pair up words and meanings                   (graded: no wrong taps)
 *   speak   say a phrase out loud                        (ungraded; the recorder scores it)
 *
 * Languages whose script most learners can't type yet (`typing.enabled`
 * false, e.g. Korean) get *spelling* builds instead of typing: the word's
 * syllables as tiles, plus a few decoys.
 */

export type Exercise =
  | { kind: "intro"; id: string; word: CourseWord }
  | {
      kind: "choose";
      id: string;
      /** the language of the prompt; options are in the other one */
      from: "target" | "en";
      prompt: string;
      /** romanisation of a target-language prompt */
      roman?: string;
      options: string[];
      answer: number;
      wordKey?: string;
    }
  | { kind: "listen"; id: string; audio: string; translation: string; options: string[]; answer: number; wordKey?: string }
  | {
      kind: "build";
      id: string;
      en: string;
      answer: string;
      tiles: string[];
      /** " " for sentences from word tiles, "" for spelling a word from syllables */
      joiner: " " | "";
      wordKey?: string;
    }
  | { kind: "type"; id: string; en: string; answer: string; accepted: string[]; wordKey?: string }
  | { kind: "match"; id: string; pairs: { text: string; en: string }[] }
  | { kind: "speak"; id: string; text: string; en: string; roman?: string };

export type ExerciseKind = Exercise["kind"];

export const GRADED: ReadonlySet<ExerciseKind> = new Set(["choose", "listen", "build", "type", "match"]);

/** First-try outcome of one graded exercise. */
export type ExerciseResult = { id: string; kind: ExerciseKind; correct: boolean; wordKey?: string };

type Rng = () => number;
type Rules = Pick<LanguageDef, "typing">;

/* ── text helpers ── */

/** Lower-case, no punctuation, single spaces. Keeps accents. */
export function normalize(s: string, rules: Rules): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(rules.typing.punctuation, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** `normalize`, plus accents removed where the language allows it. */
export function fold(s: string, rules: Rules): string {
  const n = normalize(s, rules);
  return rules.typing.foldAccents ? n.normalize("NFD").replace(/[̀-ͯ]/g, "").normalize("NFC") : n;
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

/** Word tiles for a sentence: its tokens without punctuation, case kept. */
export function tokens(s: string, rules: Rules): string[] {
  return s
    .split(/\s+/)
    .map((t) => t.replace(rules.typing.punctuation, ""))
    .filter(Boolean);
}

/** Syllable tiles for spelling a word: its characters, spaces dropped. */
export function syllables(s: string, rules: Rules): string[] {
  return Array.from(s.normalize("NFC").replace(rules.typing.punctuation, "").replace(/\s+/g, ""));
}

export type TypedVerdict = { correct: boolean; note?: string };

/**
 * Checks a typed answer. Exact (ignoring case and punctuation) is correct;
 * so is a near miss a teacher would let through with a remark:
 *   - accents missing or wrong       → "Watch the accents"
 *   - article missing or different    → "Remember the article"
 *   - one typo in a word of 6+ letters → "Small typo"
 */
export function checkTyped(input: string, accepted: string[], rules: Rules): TypedVerdict {
  const n = normalize(input, rules);
  if (!n) return { correct: false };
  const main = accepted[0];
  for (const a of accepted) if (n === normalize(a, rules)) return { correct: true };
  if (rules.typing.foldAccents) {
    for (const a of accepted) if (fold(n, rules) === fold(a, rules)) return { correct: true, note: `Watch the accents: ${main}` };
  }
  const article = rules.typing.articles;
  if (article) {
    for (const a of accepted) {
      const na = normalize(a, rules);
      if (article.test(na) && n.replace(article, "") === na.replace(article, "")) {
        return { correct: true, note: `Remember the article: ${main}` };
      }
      if (article.test(na) && fold(n, rules).replace(article, "") === fold(na, rules).replace(article, "")) {
        return { correct: true, note: `Remember the article and accents: ${main}` };
      }
    }
  }
  for (const a of accepted) {
    const na = fold(a, rules);
    if (na.length >= 6 && levenshtein(fold(n, rules), na) === 1) return { correct: true, note: `Small typo: ${main}` };
  }
  return { correct: false };
}

/** Checks tiles: the same words (or syllables) in the same order. */
export function checkBuild(chosen: string[], answer: string, joiner: " " | "", rules: Rules): boolean {
  if (joiner === "") {
    const squash = (s: string) => normalize(s, rules).replace(/\s+/g, "");
    return squash(chosen.join("")) === squash(answer);
  }
  return normalize(chosen.join(" "), rules) === normalize(tokens(answer, rules).join(" "), rules);
}

/* ── generation ── */

function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Up to `n` distinct strings from `candidates` that differ (after
 * normalisation) from `correct` and from each other. Candidates are tried in
 * order, so put the most confusable ones first.
 */
function distractors(correct: string, candidates: string[], n: number, rules: Rules): string[] {
  const seen = new Set([normalize(correct, rules)]);
  const out: string[] = [];
  for (const c of candidates) {
    const k = normalize(c, rules);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(c);
    if (out.length === n) break;
  }
  return out;
}

function options(correct: string, near: string[], far: string[], rng: Rng, rules: Rules): { options: string[]; answer: number } {
  const picks = distractors(correct, [...shuffle(near, rng), ...shuffle(far, rng)], 3, rules);
  const opts = shuffle([correct, ...picks], rng);
  return { options: opts, answer: opts.indexOf(correct) };
}

class Ids {
  private n = 0;
  next(kind: string) {
    this.n += 1;
    return `${kind}-${this.n}`;
  }
}

type Ctx = { rules: Rules; pool: Pool; rng: Rng; ids: Ids };

function chooseWord(w: CourseWord, from: "target" | "en", lessonWords: CourseWord[], x: Ctx): Exercise {
  const near = lessonWords.filter((o) => o !== w);
  const far = x.pool.words.filter((o) => o !== w);
  const pick = (o: CourseWord) => (from === "target" ? o.en : o.text);
  return {
    kind: "choose",
    id: x.ids.next("choose"),
    from,
    prompt: from === "target" ? w.text : w.en,
    roman: from === "target" ? w.roman : undefined,
    ...options(pick(w), near.map(pick), far.map(pick), x.rng, x.rules),
    wordKey: wordKey(w),
  };
}

function listenWord(w: CourseWord, lessonWords: CourseWord[], x: Ctx): Exercise {
  return {
    kind: "listen",
    id: x.ids.next("listen"),
    audio: w.text,
    translation: w.en,
    ...options(
      w.text,
      lessonWords.filter((o) => o !== w).map((o) => o.text),
      x.pool.words.filter((o) => o !== w).map((o) => o.text),
      x.rng,
      x.rules,
    ),
    wordKey: wordKey(w),
  };
}

/** Typed answer where the script allows it, syllable spelling otherwise. */
function produceWord(w: CourseWord, lessonWords: CourseWord[], x: Ctx): Exercise {
  if (x.rules.typing.enabled) {
    return { kind: "type", id: x.ids.next("type"), en: w.en, answer: w.text, accepted: [w.text, ...(w.alts ?? [])], wordKey: wordKey(w) };
  }
  const own = syllables(w.text, x.rules);
  if (own.length < 2) return chooseWord(w, "en", lessonWords, x);
  const ownSet = new Set(own);
  const spare: string[] = [];
  for (const s of shuffle([...lessonWords, ...x.pool.words].flatMap((o) => syllables(o.text, x.rules)), x.rng)) {
    if (ownSet.has(s)) continue;
    ownSet.add(s);
    spare.push(s);
    if (spare.length === Math.min(4, Math.max(2, own.length))) break;
  }
  return { kind: "build", id: x.ids.next("spell"), en: w.en, answer: w.text, tiles: shuffle([...own, ...spare], x.rng), joiner: "", wordKey: wordKey(w) };
}

function buildPhrase(p: CoursePhrase, lessonPhrases: CoursePhrase[], x: Ctx): Exercise {
  const own = tokens(p.text, x.rules);
  const ownSet = new Set(own.map((t) => t.toLowerCase()));
  const spare = [
    ...shuffle(lessonPhrases.filter((o) => o !== p).flatMap((o) => tokens(o.text, x.rules)), x.rng),
    ...shuffle(x.pool.words.flatMap((w) => tokens(w.text, x.rules)), x.rng),
  ];
  const extra: string[] = [];
  for (const t of spare) {
    const k = t.toLowerCase();
    if (ownSet.has(k)) continue;
    ownSet.add(k);
    extra.push(t);
    if (extra.length === Math.min(4, Math.max(2, Math.ceil(own.length / 2)))) break;
  }
  return { kind: "build", id: x.ids.next("build"), en: p.en, answer: p.text, tiles: shuffle([...own, ...extra], x.rng), joiner: " " };
}

/**
 * A lesson: each new word is introduced and checked once, then a matching
 * round, then the phrases built from tiles, mixed with listening, typing (or
 * spelling) and speaking.
 */
/** Most items in a lesson (a wrong answer still comes back at the end). */
export const LESSON_MAX = 14;

export function buildLessonExercises(
  lesson: CourseLesson,
  pool: Pool,
  rules: Rules,
  opts: { listen: boolean; speak: boolean },
  rng: Rng = Math.random,
): Exercise[] {
  const x: Ctx = { rules, pool, rng, ids: new Ids() };
  const out: Exercise[] = [];
  const words = lesson.words;

  // 1. Meet each word; every second word (third or fourth in a long lesson),
  //    recognise one of the group just met.
  const every = words.length > 8 ? 4 : words.length > 6 ? 3 : 2;
  words.forEach((w, i) => {
    out.push({ kind: "intro", id: x.ids.next("intro"), word: w });
    if (i % every === every - 1) {
      const pick = words[i - Math.floor(rng() * every)];
      out.push(chooseWord(pick, (i + 1) % (every * 2) === every ? "target" : "en", words, x));
    }
  });

  // 2. Match up to five of them.
  if (words.length >= 3) {
    out.push({
      kind: "match",
      id: x.ids.next("match"),
      pairs: shuffle(words, rng).slice(0, 5).map((w) => ({ text: w.text, en: w.en })),
    });
  }

  // 3. Practice, best first, until the lesson holds LESSON_MAX items. Each
  //    skill (build, listen, speak, read, write) gets a turn before any repeats.
  const room = Math.max(2, LESSON_MAX - out.length);
  const shuffledWords = shuffle(words, rng);
  const phrases = shuffle(lesson.phrases, rng);
  const candidates: (() => Exercise | null)[] = [
    () => (phrases[0] ? buildPhrase(phrases[0], lesson.phrases, x) : null),
    () => (opts.listen && shuffledWords[0] ? listenWord(shuffledWords[0], words, x) : null),
    () => {
      const sp = phrases[1] ?? phrases[0] ?? shuffledWords[0];
      return opts.speak && sp ? { kind: "speak", id: x.ids.next("speak"), text: sp.text, en: sp.en, roman: sp.roman } : null;
    },
    () => (shuffledWords[1] ? produceWord(shuffledWords[1], words, x) : null),
    () => {
      const ph = phrases[2] ?? phrases[0];
      if (!ph) return null;
      return {
        kind: "choose",
        id: x.ids.next("choose"),
        from: "target",
        prompt: ph.text,
        roman: ph.roman,
        ...options(
          ph.en,
          lesson.phrases.filter((o) => o !== ph).map((o) => o.en),
          pool.phrases.filter((o) => o !== ph).map((o) => o.en),
          rng,
          rules,
        ),
      };
    },
    () => (phrases[1] ? buildPhrase(phrases[1], lesson.phrases, x) : null),
    () => (opts.listen && shuffledWords[2] ? listenWord(shuffledWords[2], words, x) : null),
    () => (shuffledWords[3] ? produceWord(shuffledWords[3], words, x) : null),
  ];
  const picked: Exercise[] = [];
  for (const make of candidates) {
    if (picked.length >= room) break;
    const e = make();
    if (e) picked.push(e);
  }
  // Mixed, but speaking stays out of the first slot: hear before you say.
  const mixed = shuffle(picked, rng);
  const firstSpeak = mixed.findIndex((e) => e.kind === "speak");
  if (firstSpeak === 0 && mixed.length > 1) [mixed[0], mixed[1]] = [mixed[1], mixed[0]];

  return [...out, ...mixed];
}

/**
 * A review: one exercise per due word, in a random form. Each result carries
 * the word's key so the caller can reschedule it.
 */
export function buildReviewExercises(
  due: CourseWord[],
  pool: Pool,
  rules: Rules,
  opts: { listen: boolean },
  rng: Rng = Math.random,
): Exercise[] {
  const x: Ctx = { rules, pool, rng, ids: new Ids() };
  const kinds: Array<"choose_target" | "choose_en" | "produce" | "listen"> = ["choose_target", "choose_en", "produce", "produce"];
  if (opts.listen) kinds.push("listen");
  return shuffle(due, rng).map((w) => {
    const k = kinds[Math.floor(rng() * kinds.length)];
    if (k === "produce") return produceWord(w, due, x);
    if (k === "listen") return listenWord(w, due, x);
    return chooseWord(w, k === "choose_target" ? "target" : "en", due, x);
  });
}

export type DrillSkill = "listen" | "speak" | "read" | "write";

/**
 * A short practice drill in one skill, from words and phrases already learned
 * (finished lessons only). Ungraded speaking items still count as practice.
 */
export function buildDrillExercises(
  skill: DrillSkill,
  learned: Pool,
  rules: Rules,
  opts: { listen: boolean },
  rng: Rng = Math.random,
): Exercise[] {
  const x: Ctx = { rules, pool: learned, rng, ids: new Ids() };
  const words = shuffle(learned.words, rng).slice(0, 8);
  const phrases = shuffle(learned.phrases, rng);
  const out: Exercise[] = [];

  if (skill === "listen") {
    if (opts.listen) for (const w of words.slice(0, 6)) out.push(listenWord(w, learned.words, x));
    for (const p of phrases.slice(0, 3)) {
      out.push({
        kind: "choose", id: x.ids.next("choose"), from: "target", prompt: p.text, roman: p.roman,
        ...options(p.en, [], learned.phrases.filter((o) => o !== p).map((o) => o.en), rng, rules),
      });
    }
  } else if (skill === "speak") {
    const items = phrases.length >= 3 ? phrases.slice(0, 6) : [...phrases, ...words].slice(0, 6);
    for (const it of items) out.push({ kind: "speak", id: x.ids.next("speak"), text: it.text, en: it.en, roman: it.roman });
  } else if (skill === "read") {
    for (const p of phrases.slice(0, 4)) {
      out.push({
        kind: "choose", id: x.ids.next("choose"), from: "target", prompt: p.text, roman: p.roman,
        ...options(p.en, [], learned.phrases.filter((o) => o !== p).map((o) => o.en), rng, rules),
      });
    }
    for (const w of words.slice(0, 8 - out.length)) out.push(chooseWord(w, "target", learned.words, x));
  } else {
    for (const p of phrases.slice(0, 4)) out.push(buildPhrase(p, learned.phrases, x));
    for (const w of words.slice(0, 8 - out.length)) out.push(produceWord(w, learned.words, x));
  }
  return shuffle(out, rng);
}

/** Questions in a unit test-out, and how many must be right first time. */
export const UNIT_TEST_SIZE = 10;
export const UNIT_TEST_PASS = 8;

/**
 * "Too easy? Test out": ten questions on a whole unit's words and phrases,
 * no new-word cards and no speaking. Passing (8 of 10 right first time)
 * skips the rest of the unit.
 */
export function buildUnitTest(
  unitLessons: CourseLesson[],
  pool: Pool,
  rules: Rules,
  opts: { listen: boolean },
  rng: Rng = Math.random,
): Exercise[] {
  const x: Ctx = { rules, pool, rng, ids: new Ids() };
  const words = shuffle(unitLessons.flatMap((l) => l.words), rng);
  const phrases = shuffle(unitLessons.flatMap((l) => l.phrases), rng);
  const out: Exercise[] = [];
  const plan: (() => Exercise | null)[] = [
    () => (words[0] ? chooseWord(words[0], "target", words, x) : null),
    () => (phrases[0] ? buildPhrase(phrases[0], phrases, x) : null),
    () => (words[1] ? (opts.listen ? listenWord(words[1], words, x) : chooseWord(words[1], "en", words, x)) : null),
    () => (words[2] ? produceWord(words[2], words, x) : null),
    () => (words[3] ? chooseWord(words[3], "en", words, x) : null),
    () => {
      const ph = phrases[1];
      if (!ph) return null;
      return {
        kind: "choose", id: x.ids.next("choose"), from: "target", prompt: ph.text, roman: ph.roman,
        ...options(ph.en, phrases.filter((o) => o !== ph).map((o) => o.en), pool.phrases.filter((o) => o !== ph).map((o) => o.en), rng, rules),
      };
    },
    () => (words[4] ? chooseWord(words[4], "target", words, x) : null),
    () => (phrases[2] ? buildPhrase(phrases[2], phrases, x) : null),
    () => (words[5] ? produceWord(words[5], words, x) : null),
    () => (words[6] ? (opts.listen ? listenWord(words[6], words, x) : chooseWord(words[6], "target", words, x)) : null),
    () => (words[7] ? chooseWord(words[7], "en", words, x) : null),
    () => (phrases[3] ? buildPhrase(phrases[3], phrases, x) : null),
  ];
  for (const make of plan) {
    if (out.length >= UNIT_TEST_SIZE) break;
    const e = make();
    if (e) out.push(e);
  }
  return shuffle(out, rng);
}
