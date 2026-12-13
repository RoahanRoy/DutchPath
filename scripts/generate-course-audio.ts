/**
 * Pre-renders the language courses' audio (lib/courses/*) with Google Cloud
 * TTS Chirp3-HD: one MP3 per word, phrase, sentence tile, Korean spelling
 * syllable and Hangul chart sample. Uploads to the public `course-audio`
 * bucket and writes each language's manifest. See lib/speech/clips.ts for
 * the layout; the app plays these in place of the device voice.
 *
 * Run:
 *   GOOGLE_APPLICATION_CREDENTIALS=./gcp-key.json \
 *     node --env-file=.env.local --import tsx scripts/generate-course-audio.ts [--force] [--dry-run] [nl es ko]
 *
 * Only clips missing from the manifest are made, unless --force. --dry-run
 * counts clips and characters without calling Google. Safe to re-run after
 * adding lessons: it fills in just the new text. Google's free tier covers
 * 1M Chirp3-HD characters a month; the whole course is ~30k.
 */

import { createClient } from "@supabase/supabase-js";
import { getCourse } from "@/lib/courses";
import { tokens, syllables } from "@/lib/courses/exercises";
import { HANGUL_GROUPS } from "@/lib/courses/hangul";
import { LANGUAGES, LANG_CODES, type LangCode } from "@/lib/languages";
import { CLIP_BUCKET, clipKey, clipPath, clipText, manifestPath, type ClipManifest } from "@/lib/speech/clips";
import { synthesize } from "./lib/tts";

const args = process.argv.slice(2);
const FORCE = args.includes("--force");
const DRY = args.includes("--dry-run");
const ONLY = args.filter((a) => !a.startsWith("--")) as LangCode[];

const VOICE: Record<LangCode, string> = {
  nl: "nl-NL-Chirp3-HD-Kore",
  es: "es-ES-Chirp3-HD-Kore",
  ko: "ko-KR-Chirp3-HD-Kore",
};
/** Baked into the files; the app plays normal at 1× and slow by lowering playbackRate. */
const RATE = 0.95;
/** Refuse to run past this many characters in one go: a guard on the free tier. */
const CHAR_LIMIT = 200_000;
const CONCURRENCY = 4;

/** Every text the course can speak: what `speak()` is called with. */
function textsFor(lang: LangCode): Set<string> {
  const course = getCourse(lang);
  const rules = LANGUAGES[lang];
  const out = new Set<string>();
  const add = (t: string) => {
    const c = clipText(t);
    if (c) out.add(c);
  };
  for (const lesson of course.lessons) {
    for (const w of lesson.words) {
      add(w.text);
      tokens(w.text, rules).forEach(add);
      if (!rules.typing.enabled) syllables(w.text, rules).forEach(add);
    }
    for (const p of lesson.phrases) {
      add(p.text);
      tokens(p.text, rules).forEach(add);
    }
  }
  if (lang === "ko") {
    add("한");
    for (const g of HANGUL_GROUPS) for (const l of g.letters) add(l.sample);
  }
  return out;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SERVICE_ROLE) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY (use node --env-file=.env.local)");
  process.exit(1);
}
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });

async function ensureBucket() {
  const { data } = await supabase.storage.getBucket(CLIP_BUCKET);
  if (data) return;
  const { error } = await supabase.storage.createBucket(CLIP_BUCKET, { public: true, allowedMimeTypes: ["audio/mpeg", "application/json"] });
  if (error) throw error;
  console.log(`Created public bucket ${CLIP_BUCKET}.`);
}

async function readManifest(lang: LangCode): Promise<ClipManifest | null> {
  const { data, error } = await supabase.storage.from(CLIP_BUCKET).download(manifestPath(lang));
  if (error || !data) return null;
  try {
    return JSON.parse(await data.text()) as ClipManifest;
  } catch {
    return null;
  }
}

async function writeManifest(lang: LangCode, m: ClipManifest) {
  const body = Buffer.from(JSON.stringify(m));
  const { error } = await supabase.storage.from(CLIP_BUCKET).upload(manifestPath(lang), body, {
    contentType: "application/json",
    upsert: true,
    // Short: a re-run should reach learners within minutes.
    cacheControl: "300",
  });
  if (error) throw error;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Synthesises with retries on quota / transient errors (gRPC 8, 13, 14). */
async function synth(text: string, voice: string): Promise<Buffer> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await synthesize(text, voice, RATE);
    } catch (e) {
      const code = (e as { code?: number }).code;
      if (attempt < 5 && (code === 8 || code === 13 || code === 14)) {
        await sleep(2000 * 2 ** attempt);
        continue;
      }
      throw e;
    }
  }
}

async function run(lang: LangCode) {
  const voice = VOICE[lang];
  const salt = `${voice}@${RATE}`;
  const texts = [...textsFor(lang)];
  const prev = FORCE || DRY ? null : await readManifest(lang);
  const have = new Set(prev && prev.salt === salt ? prev.keys : []);
  const wanted = new Map(texts.map((t) => [clipKey(salt, t), t]));
  const todo = [...wanted].filter(([k]) => !have.has(k));
  const chars = todo.reduce((n, [, t]) => n + t.length, 0);
  console.log(`${lang}: ${wanted.size} clips, ${todo.length} to make (${chars.toLocaleString()} chars) with ${voice}`);
  if (DRY || todo.length === 0) return chars;
  if (chars > CHAR_LIMIT) throw new Error(`${lang}: ${chars} chars exceeds the ${CHAR_LIMIT} guard; raise CHAR_LIMIT deliberately`);

  // Keys still in the course and already made, plus each new one as it lands.
  const done = new Set([...have].filter((k) => wanted.has(k)));
  let next = 0;
  let made = 0;
  const failed: string[] = [];
  async function worker() {
    while (next < todo.length) {
      const [key, text] = todo[next++];
      try {
        const buf = await synth(text, voice);
        const { error } = await supabase.storage.from(CLIP_BUCKET).upload(clipPath(lang, key), buf, {
          contentType: "audio/mpeg",
          upsert: true,
          cacheControl: "31536000",
        });
        if (error) throw error;
        done.add(key);
        made++;
        if (made % 100 === 0) {
          console.log(`  ${lang}: ${made}/${todo.length}`);
          await writeManifest(lang, { salt, keys: [...done] }); // partial runs stay usable
        }
      } catch (e) {
        failed.push(text);
        console.error(`  ${lang}: failed "${text}": ${(e as Error).message}`);
        // Billing / permission problems won't fix themselves: stop early.
        if ((e as { code?: number }).code === 7) throw e;
      }
    }
  }
  try {
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  } finally {
    await writeManifest(lang, { salt, keys: [...done] });
  }
  console.log(`${lang}: made ${made}, ${failed.length} failed, manifest has ${done.size}/${wanted.size}`);
  return chars;
}

async function main() {
  const langs = ONLY.length ? ONLY : [...LANG_CODES];
  if (!DRY) await ensureBucket();
  let total = 0;
  for (const lang of langs) total += await run(lang);
  console.log(`Done. ${total.toLocaleString()} characters ${DRY ? "would be" : "were"} sent to Google.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
