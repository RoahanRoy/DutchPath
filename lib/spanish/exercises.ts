import { wordKey, type SpanishLesson, type SpanishPhrase, type SpanishWord } from "./course";

/**
 * Exercise generation and answer checking for the Spanish track. Pure (no
 * React, no Supabase); the randomness source is injectable so a session can
 * be generated in an event handler (never during render, which would differ
 * between server and client).
 *
 * Exercise kinds:
 *   intro   new-word card                          (ungraded)
 *   choose  pick the meaning: es→en or en→es       (graded)
 *   listen  hear Spanish, pick what was said       (graded; needs a Spanish voice)
 *   build   tap word tiles into the Spanish        (graded)
 *   type    type the Spanish for an English word   (graded; accent / article / typo tolerant)
 *   match   pair up Spanish and English            (graded: no wrong taps)
 *   speak   say a phrase out loud                  (ungraded; the recorder scores it)
 */

export type Exercise =
  | { kind: "intro"; id: string; word: SpanishWord }
  | {
      kind: "choose";
      id: string;
      /** the language of the prompt; options are in the other one */
      from: "es" | "en";
      prompt: string;
      options: string[];
      answer: number;
      wordKey?: string;
    }
  | { kind: "listen"; id: string; audio: string; translation: string; options: string[]; answer: number; wordKey?: string }
  | { kind: "build"; id: string; en: string; answer: string; tiles: string[] }
  | { kind: "type"; id: string; en: string; answer: string; accepted: string[]; wordKey?: string }
  | { kind: "match"; id: string; pairs: { es: string; en: string }[] }
  | { kind: "speak"; id: string; es: string; en: string };

export type ExerciseKind = Exercise["kind"];

export const GRADED: ReadonlySet<ExerciseKind> = new Set(["choose", "listen", "build", "type", "match"]);

/** First-try outcome of one graded exercise. */
export type ExerciseResult = { id: string; kind: ExerciseKind; correct: boolean; wordKey?: string };

type Rng = () => number;

/* ── text helpers ── */

/** Lower-case, no ¿¡?!.,;: quotes, single spaces. Keeps accents. */
export function normalize(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[¿¡?!.,;:"'“”«»…]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** `normalize` plus accents (and ñ → n) removed. */
export function stripAccents(s: string): string {
  return normalize(s).normalize("NFD").replace(/[̀-ͯ]/g, "");
}

const ARTICLE = /^(el|la|los|las|un|una|unos|unas) /;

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
export function tokens(s: string): string[] {
  return s
    .split(/\s+/)
    .map((t) => t.replace(/[¿¡?!.,;:"'“”«»…]/g, ""))
    .filter(Boolean);
}

export type TypedVerdict = { correct: boolean; note?: string };

/**
 * Checks a typed answer. Exact (ignoring case and punctuation) is correct;
 * so is a near miss that a teacher would let through with a remark:
 *   - accents missing or wrong       → "Watch the accents"
 *   - article missing or different    → "Remember the article"
 *   - one typo in a word of 6+ letters → "Small typo"
 */
export function checkTyped(input: string, accepted: string[]): TypedVerdict {
  const n = normalize(input);
  if (!n) return { correct: false };
  const main = accepted[0];
  for (const a of accepted) if (n === normalize(a)) return { correct: true };
  for (const a of accepted) {
    if (stripAccents(n) === stripAccents(a)) return { correct: true, note: `Watch the accents: ${main}` };
  }
  for (const a of accepted) {
    const na = normalize(a);
    if (ARTICLE.test(na) && n.replace(ARTICLE, "") === na.replace(ARTICLE, "")) {
      return { correct: true, note: `Remember the article: ${main}` };
    }
    if (ARTICLE.test(na) && stripAccents(n).replace(ARTICLE, "") === stripAccents(na).replace(ARTICLE, "")) {
      return { correct: true, note: `Remember the article and accents: ${main}` };
    }
  }
  for (const a of accepted) {
    const na = stripAccents(a);
    if (na.length >= 6 && levenshtein(stripAccents(n), na) === 1) return { correct: true, note: `Small typo: ${main}` };
  }
  return { correct: false };
}

/** Checks a tile sentence: the same words in the same order. */
export function checkBuild(chosen: string[], answer: string): boolean {
  return normalize(chosen.join(" ")) === normalize(tokens(answer).join(" "));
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
function distractors(correct: string, candidates: string[], n: number): string[] {
  const seen = new Set([normalize(correct)]);
  const out: string[] = [];
  for (const c of candidates) {
    const k = normalize(c);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(c);
    if (out.length === n) break;
  }
  return out;
}

function options(correct: string, near: string[], far: string[], rng: Rng): { options: string[]; answer: number } {
  const picks = distractors(correct, [...shuffle(near, rng), ...shuffle(far, rng)], 3);
  const opts = shuffle([correct, ...picks], rng);
  return { options: opts, answer: opts.indexOf(correct) };
}

export type Pool = { words: SpanishWord[]; phrases: SpanishPhrase[] };

class Ids {
  private n = 0;
  next(kind: string) {
    this.n += 1;
    return `${kind}-${this.n}`;
  }
}

function chooseWord(w: SpanishWord, from: "es" | "en", lessonWords: SpanishWord[], pool: Pool, rng: Rng, ids: Ids): Exercise {
  const near = lessonWords.filter((x) => x !== w);
  const far = pool.words.filter((x) => x !== w);
  const correct = from === "es" ? w.en : w.es;
  const pick = (x: SpanishWord) => (from === "es" ? x.en : x.es);
  return {
    kind: "choose",
    id: ids.next("choose"),
    from,
    prompt: from === "es" ? w.es : w.en,
    ...options(correct, near.map(pick), far.map(pick), rng),
    wordKey: wordKey(w),
  };
}

function listenWord(w: SpanishWord, lessonWords: SpanishWord[], pool: Pool, rng: Rng, ids: Ids): Exercise {
  return {
    kind: "listen",
    id: ids.next("listen"),
    audio: w.es,
    translation: w.en,
    ...options(
      w.es,
      lessonWords.filter((x) => x !== w).map((x) => x.es),
      pool.words.filter((x) => x !== w).map((x) => x.es),
      rng,
    ),
    wordKey: wordKey(w),
  };
}

function typeWord(w: SpanishWord, ids: Ids): Exercise {
  return { kind: "type", id: ids.next("type"), en: w.en, answer: w.es, accepted: [w.es, ...(w.alts ?? [])], wordKey: wordKey(w) };
}

function buildPhrase(p: SpanishPhrase, lessonPhrases: SpanishPhrase[], pool: Pool, rng: Rng, ids: Ids): Exercise {
  const own = tokens(p.es);
  const ownSet = new Set(own.map((t) => t.toLowerCase()));
  const spare = [
    ...shuffle(lessonPhrases.filter((x) => x !== p).flatMap((x) => tokens(x.es)), rng),
    ...shuffle(pool.words.flatMap((w) => tokens(w.es)), rng),
  ];
  const extra: string[] = [];
  for (const t of spare) {
    const k = t.toLowerCase();
    if (ownSet.has(k)) continue;
    ownSet.add(k);
    extra.push(t);
    if (extra.length === Math.min(4, Math.max(2, Math.ceil(own.length / 2)))) break;
  }
  return { kind: "build", id: ids.next("build"), en: p.en, answer: p.es, tiles: shuffle([...own, ...extra], rng) };
}

/**
 * A lesson: each new word is introduced and checked once, then a matching
 * round, then the phrases built from tiles, mixed with listening, typing and
 * speaking.
 */
export function buildLessonExercises(
  lesson: SpanishLesson,
  pool: Pool,
  opts: { listen: boolean; speak: boolean },
  rng: Rng = Math.random,
): Exercise[] {
  const ids = new Ids();
  const out: Exercise[] = [];
  const words = lesson.words;

  // 1. Meet each word, then recognise it straight away.
  words.forEach((w, i) => {
    out.push({ kind: "intro", id: ids.next("intro"), word: w });
    out.push(chooseWord(w, i % 2 === 0 ? "es" : "en", words, pool, rng, ids));
  });

  // 2. Match up to five of them.
  if (words.length >= 3) {
    out.push({
      kind: "match",
      id: ids.next("match"),
      pairs: shuffle(words, rng).slice(0, 5).map((w) => ({ es: w.es, en: w.en })),
    });
  }

  // 3. Everything else, mixed.
  const rest: Exercise[] = [];
  for (const p of lesson.phrases) rest.push(buildPhrase(p, lesson.phrases, pool, rng, ids));
  const shuffledWords = shuffle(words, rng);
  for (const w of shuffledWords.slice(0, 2)) rest.push(typeWord(w, ids));
  if (opts.listen) {
    for (const w of shuffledWords.slice(2, 4)) rest.push(listenWord(w, words, pool, rng, ids));
  }
  // A whole phrase to understand.
  const p = lesson.phrases[Math.floor(rng() * lesson.phrases.length)];
  if (p) {
    rest.push({
      kind: "choose",
      id: ids.next("choose"),
      from: "es",
      prompt: p.es,
      ...options(
        p.en,
        lesson.phrases.filter((x) => x !== p).map((x) => x.en),
        pool.phrases.filter((x) => x !== p).map((x) => x.en),
        rng,
      ),
    });
  }
  const mixed = shuffle(rest, rng);

  // Speaking goes in the second half, after the learner has heard the phrases.
  if (opts.speak) {
    const spoken = shuffle(lesson.phrases, rng).slice(0, 2);
    spoken.forEach((sp, i) => {
      const at = Math.min(mixed.length, Math.floor(mixed.length / 2) + 1 + i * 3);
      mixed.splice(at, 0, { kind: "speak", id: ids.next("speak"), es: sp.es, en: sp.en });
    });
  }

  return [...out, ...mixed];
}

/**
 * A review: one exercise per due word, in a random form. Each result carries
 * the word's key so the caller can reschedule it.
 */
export function buildReviewExercises(
  due: SpanishWord[],
  pool: Pool,
  opts: { listen: boolean },
  rng: Rng = Math.random,
): Exercise[] {
  const ids = new Ids();
  const kinds: Array<"choose_es" | "choose_en" | "type" | "listen"> = ["choose_es", "choose_en", "type", "type"];
  if (opts.listen) kinds.push("listen");
  return shuffle(due, rng).map((w) => {
    const k = kinds[Math.floor(rng() * kinds.length)];
    if (k === "type") return typeWord(w, ids);
    if (k === "listen") return listenWord(w, due, pool, rng, ids);
    return chooseWord(w, k === "choose_es" ? "es" : "en", due, pool, rng, ids);
  });
}
