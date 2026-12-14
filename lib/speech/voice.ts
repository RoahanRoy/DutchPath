"use client";

import { clipKey, clipPath, clipPublicUrl, clipText, manifestPath, type ClipManifest } from "./clips";

/**
 * Native-speaker audio. First choice is a pre-rendered clip (lib/speech/clips.ts,
 * made by scripts/generate-course-audio.ts), played through one shared
 * <audio> element: that works in every browser, Safari included. Otherwise
 * the device's own voices (speechSynthesis), free and needing nothing stored,
 * used whenever a text has no clip and an item has no pre-generated
 * `audio_url`. Apple's and Google's nl-NL / es-ES voices are decent; some
 * Windows installs have no voice for a language at all, in which case
 * `voiceStatus()` reports "none" and the UI hides the play buttons rather than
 * letting an English voice mangle the text.
 *
 * `speak` is synchronous up to `speechSynthesis.speak()` so it still counts as
 * part of the user's tap on iOS Safari; voices are warmed on mount with
 * `warmVoices()`.
 *
 * Dutch is the default everywhere; other courses pass their own BCP-47 tag
 * (`LANGUAGES[code].speech` in lib/languages.ts), e.g. "es-ES" or "ko-KR".
 */

/** A BCP-47 tag with a region, like "nl-NL" or "ko-KR". */
export type SpeechLang = `${string}-${string}`;

export const NORMAL_RATE = 0.95;
export const SLOW_RATE = 0.7;

const cached = new Map<SpeechLang, SpeechSynthesisVoice[]>(); // per language, best first
let loaded = false; // true once the browser has reported its voice list
// Chrome can garbage-collect an in-flight utterance and then never fire its
// `end` event; holding a reference prevents that.
let speaking: SpeechSynthesisUtterance | null = null;

/* ── Pre-rendered clips ── */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
/** Per course folder ("nl"): the manifest once fetched, null if there is none. */
const clipSets = new Map<string, { salt: string; keys: Set<string> } | null>();
const clipLoads = new Map<string, Promise<void>>();
let audioEl: HTMLAudioElement | null = null;
let playing: { el: HTMLAudioElement; finish: () => void } | null = null;
// 0.1 s of silence: played inside a tap to unlock the element for later autoplay (iOS, Safari).
const SILENCE =
  "data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";

const folder = (lang: SpeechLang) => lang.split("-")[0].toLowerCase();

/** Fetches the clip manifest for `lang` once; a failure just means "no clips". */
function loadClips(lang: SpeechLang): Promise<void> {
  const dir = folder(lang);
  const existing = clipLoads.get(dir);
  if (existing) return existing;
  const p = (async () => {
    if (!SUPABASE_URL || typeof fetch === "undefined") {
      clipSets.set(dir, null);
      return;
    }
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(clipPublicUrl(SUPABASE_URL, manifestPath(dir)), { signal: ctrl.signal });
      clearTimeout(t);
      const m = res.ok ? ((await res.json()) as ClipManifest) : null;
      clipSets.set(dir, m && m.keys?.length ? { salt: m.salt, keys: new Set(m.keys) } : null);
    } catch {
      clipSets.set(dir, null);
      clipLoads.delete(dir); // offline or slow: try again next time
    }
  })();
  clipLoads.set(dir, p);
  return p;
}

function clipUrl(text: string, lang: SpeechLang): string | null {
  const set = clipSets.get(folder(lang));
  if (!set) return null;
  const key = clipKey(set.salt, text);
  return set.keys.has(key) ? clipPublicUrl(SUPABASE_URL, clipPath(folder(lang), key)) : null;
}

function getAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.preload = "auto";
  }
  return audioEl;
}

function stopClip() {
  if (!playing) return;
  const { el, finish } = playing;
  playing = null;
  el.pause();
  finish();
}

/**
 * Plays an audio file through the shared element (unlocked by `primeSpeech()`,
 * so it may play outside a tap on iOS). Resolves when it ends, fails or is
 * stopped by `stopSpeaking()` or the next play. Synchronous up to play().
 */
export function playAudio(url: string, playbackRate = 1): Promise<void> {
  if (!getAudio()) return Promise.resolve();
  setAudioSession("playback");
  return playClip(url, playbackRate);
}

/**
 * iOS (Safari 17+): which audio mode the page is in. Using the microphone
 * switches to a call-style "play-and-record" mode, and Safari doesn't always
 * switch back, which leaves later playback silent or in the earpiece. Set
 * "play-and-record" before capturing and "playback" once it ends. A no-op
 * where `navigator.audioSession` doesn't exist.
 */
export function setAudioSession(type: "playback" | "play-and-record" | "auto") {
  if (typeof navigator === "undefined") return;
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (!session) return;
  try {
    if (session.type !== type) session.type = type;
  } catch {
    // Older WebKit: unsupported value.
  }
}

function playClip(url: string, playbackRate: number): Promise<void> {
  const el = getAudio()!;
  stopClip();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      el.onended = el.onerror = null;
      if (playing?.el === el && playing.finish === finish) playing = null;
      resolve();
    };
    const guard = setTimeout(finish, 15000);
    playing = { el, finish };
    el.onended = finish;
    el.onerror = finish;
    el.src = url;
    // Safari resets playbackRate on a new src, so set the default too.
    el.defaultPlaybackRate = playbackRate;
    el.playbackRate = playbackRate;
    el.preservesPitch = true;
    void el.play().catch(finish);
  });
}

export function speechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

function rank(v: SpeechSynthesisVoice, want: SpeechLang): number {
  const lang = v.lang.toLowerCase().replace("_", "-");
  const exact = want.toLowerCase();
  const base = exact.split("-")[0];
  let s: number;
  if (lang === exact) s = 100;
  else if (lang.startsWith(`${base}-`) || lang === base) s = 50; // nl-BE, es-MX: a fallback only
  else return -1;
  if (/premium|enhanced|natural|neural|siri/i.test(v.name)) s += 20;
  if (/google/i.test(v.name)) s += 15;
  if (!v.localService) s += 5;
  return s;
}

function pick(all: SpeechSynthesisVoice[], lang: SpeechLang) {
  if (all.length > 0) loaded = true;
  const list = all.filter((v) => rank(v, lang) >= 0).sort((a, b) => rank(b, lang) - rank(a, lang));
  cached.set(lang, list);
  return list;
}

/** Loads the voice list (async on Chrome) and caches the voices for `lang`. */
export function warmVoices(lang: SpeechLang = "nl-NL"): Promise<SpeechSynthesisVoice[]> {
  const clips = loadClips(lang);
  return Promise.all([deviceVoices(lang), clips]).then(([v]) => v);
}

function deviceVoices(lang: SpeechLang): Promise<SpeechSynthesisVoice[]> {
  if (!speechSynthesisSupported()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length > 0) return Promise.resolve(pick(now, lang));
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener("voiceschanged", done);
      resolve(pick(synth.getVoices(), lang));
    };
    synth.addEventListener("voiceschanged", done);
    setTimeout(done, 1500);
  });
}

/**
 * "ok" = clips or a device voice exist, "unknown" = not reported yet, "none" =
 * nothing can speak `lang`. Clips count as a voice: they cover the courses.
 */
export function voiceStatus(lang: SpeechLang = "nl-NL"): "ok" | "unknown" | "none" {
  if (clipSets.get(folder(lang)) && getAudio()) return "ok";
  if (!speechSynthesisSupported()) return "none";
  const list = cached.get(lang);
  if (list && list.length > 0) return "ok";
  return loaded ? "none" : "unknown";
}

/** Unlocks speech on iOS and Safari: call inside a tap before any non-tap speech. */
export function primeSpeech() {
  const el = getAudio();
  if (el && !playing) {
    el.src = SILENCE;
    void el.play().catch(() => {});
  }
  if (!speechSynthesisSupported()) return;
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  window.speechSynthesis.speak(u);
}

/**
 * Cancels only when something is queued: Chrome can drop an utterance that is
 * spoken straight after a needless cancel().
 */
export function stopSpeaking() {
  stopClip();
  if (!speechSynthesisSupported()) return;
  const synth = window.speechSynthesis;
  if (synth.speaking || synth.pending) synth.cancel();
}

/**
 * Speaks `text` in `lang` (Dutch by default). `variant: 1` picks a different
 * voice where the device has more than one (role-play partners vs the
 * learner's model line). Resolves when speech ends or is interrupted; never
 * rejects.
 */
export function speak(
  text: string,
  opts: { lang?: SpeechLang; rate?: number; variant?: 0 | 1 } = {},
): Promise<void> {
  const lang = opts.lang ?? "nl-NL";
  void loadClips(lang); // for callers that never warmed up: ready by the next tap
  const url = clipText(text) ? clipUrl(text, lang) : null;
  if (url) {
    stopSpeaking();
    // Clips are rendered at NORMAL_RATE; other rates slow them down.
    return playAudio(url, (opts.rate ?? NORMAL_RATE) / NORMAL_RATE);
  }
  if (!speechSynthesisSupported()) return Promise.resolve();
  const synth = window.speechSynthesis;
  stopSpeaking();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const voices = cached.get(lang) ?? [];
  const v = voices[opts.variant === 1 && voices.length > 1 ? 1 : 0];
  if (v) u.voice = v;
  u.rate = opts.rate ?? NORMAL_RATE;
  speaking = u;
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      if (speaking === u) speaking = null;
      resolve();
    };
    // If `end` never arrives (a known Chrome/Safari flake), don't stall the
    // caller: give up after a generous estimate of the utterance's length.
    const guard = setTimeout(finish, 3000 + (text.length * 120) / u.rate);
    u.onend = finish;
    u.onerror = finish;
    synth.speak(u);
  });
}

/* ── Dutch shorthands, used by the Speaking track ── */

export function warmDutchVoices() {
  return warmVoices("nl-NL");
}

export function dutchVoiceStatus() {
  return voiceStatus("nl-NL");
}

export function speakDutch(text: string, opts: { rate?: number; variant?: 0 | 1 } = {}) {
  return speak(text, { ...opts, lang: "nl-NL" });
}
