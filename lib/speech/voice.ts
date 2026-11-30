"use client";

/**
 * Native-speaker audio from the device's own Dutch voice (speechSynthesis).
 * Free and needs nothing stored: used whenever an item has no pre-generated
 * `audio_url`. Apple's and Google's nl-NL voices are decent; some Windows
 * installs have no Dutch voice at all, in which case `dutchVoiceStatus()`
 * reports "none" and the UI hides the play buttons rather than letting an
 * English voice mangle the Dutch.
 *
 * `speakDutch` is synchronous up to `speechSynthesis.speak()` so it still
 * counts as part of the user's tap on iOS Safari; voices are warmed on mount
 * with `warmDutchVoices()`.
 */

export const NORMAL_RATE = 0.95;
export const SLOW_RATE = 0.7;

let cached: SpeechSynthesisVoice[] | null = null; // Dutch voices, best first
let loaded = false; // true once the browser has reported its voice list
// Chrome can garbage-collect an in-flight utterance and then never fire its
// `end` event; holding a reference prevents that.
let speaking: SpeechSynthesisUtterance | null = null;

export function speechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

function rank(v: SpeechSynthesisVoice): number {
  const lang = v.lang.toLowerCase().replace("_", "-");
  let s: number;
  if (lang === "nl-nl") s = 100;
  else if (lang.startsWith("nl")) s = 50; // nl-BE: Flemish, a fallback only
  else return -1;
  if (/premium|enhanced|natural|neural|siri/i.test(v.name)) s += 20;
  if (/google/i.test(v.name)) s += 15;
  if (!v.localService) s += 5;
  return s;
}

function pick(all: SpeechSynthesisVoice[]) {
  if (all.length > 0) loaded = true;
  cached = all.filter((v) => rank(v) >= 0).sort((a, b) => rank(b) - rank(a));
  return cached;
}

/** Loads the voice list (async on Chrome) and caches the Dutch voices. */
export function warmDutchVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!speechSynthesisSupported()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length > 0) return Promise.resolve(pick(now));
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener("voiceschanged", done);
      resolve(pick(synth.getVoices()));
    };
    synth.addEventListener("voiceschanged", done);
    setTimeout(done, 1500);
  });
}

/** "ok" = a Dutch voice exists, "unknown" = list not reported yet, "none" = no Dutch voice. */
export function dutchVoiceStatus(): "ok" | "unknown" | "none" {
  if (!speechSynthesisSupported()) return "none";
  if (cached && cached.length > 0) return "ok";
  return loaded ? "none" : "unknown";
}

/** Unlocks speech on iOS: call inside a tap before any non-tap speech. */
export function primeSpeech() {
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
  if (!speechSynthesisSupported()) return;
  const synth = window.speechSynthesis;
  if (synth.speaking || synth.pending) synth.cancel();
}

/**
 * Speaks `text` in Dutch. `variant: 1` picks a different voice where the
 * device has more than one (role-play partners vs the learner's model line).
 * Resolves when speech ends or is interrupted; never rejects.
 */
export function speakDutch(text: string, opts: { rate?: number; variant?: 0 | 1 } = {}): Promise<void> {
  if (!speechSynthesisSupported()) return Promise.resolve();
  const synth = window.speechSynthesis;
  stopSpeaking();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "nl-NL";
  const voices = cached ?? [];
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
