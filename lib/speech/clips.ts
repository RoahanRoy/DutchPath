/**
 * Pre-rendered course audio ("clips"): one MP3 per word, phrase or tile,
 * generated offline by scripts/generate-course-audio.ts and played by
 * `speak()` in lib/speech/voice.ts in preference to the device's voice, which
 * Safari in particular often lacks or won't report.
 *
 * Storage, in the public `course-audio` bucket:
 *
 *   {lang}/manifest.json     { salt, keys }: the clips that exist, short cache
 *   {lang}/{key}.mp3         one clip, immutable, 1-year cache
 *
 * `key` hashes the manifest's `salt` (voice and speaking rate) with the text,
 * so a new voice or rate yields new file names and never a stale cached file.
 * Shared by the generator and the browser, so both name files identically:
 * keep it free of Node and DOM APIs.
 */

export const CLIP_BUCKET = "course-audio";

export type ClipManifest = {
  /** voice and rate the clips were made with, e.g. "nl-NL-Chirp3-HD-Kore@0.95" */
  salt: string;
  /** keys of every clip uploaded for this language */
  keys: string[];
};

/** The form of a text that clips are keyed on: NFC, trimmed, single spaces. */
export function clipText(text: string): string {
  return text.normalize("NFC").trim().replace(/\s+/g, " ");
}

/** cyrb53: a fast, well-spread 53-bit string hash; synchronous on purpose (see voice.ts). */
function cyrb53(str: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

export function clipKey(salt: string, text: string): string {
  return cyrb53(`${salt}\n${clipText(text)}`).toString(36);
}

/** Path inside the bucket. `lang` is the course code: "nl", "es", "ko". */
export function clipPath(lang: string, key: string): string {
  return `${lang}/${key}.mp3`;
}

export function manifestPath(lang: string): string {
  return `${lang}/manifest.json`;
}

/** Public URL of a bucket object, from the project URL. */
export function clipPublicUrl(supabaseUrl: string, objectPath: string): string {
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${CLIP_BUCKET}/${objectPath}`;
}
