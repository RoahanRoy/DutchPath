"use client";

import { SpeechError, type PronResult, type SpeechErrorCode } from "./types";
import { scoreAgainstReference } from "./match";
import type { SpeechLang } from "./voice";

/**
 * Free pronunciation feedback from the browser's built-in speech recognition
 * (Web Speech API, nl-NL or es-ES): Chrome / Edge send audio to Google, Safari to
 * Apple. Firefox has none, so `browserRecognitionSupported()` is false there
 * and the recorder falls back to compare-by-ear.
 *
 * What it measures: whether a Dutch (or Spanish) recogniser understood each word, not how
 * each sound was articulated. A word it heard is "understood" (100), a word
 * it didn't is not (0); the score is the share understood. Recognisers lean
 * on context, so this is generous: a near-miss in a predictable sentence can
 * still pass. Sound-level grading needs the Azure engine.
 */

type SRAlternative = { transcript: string; confidence: number };
type SRResult = ArrayLike<SRAlternative> & { isFinal: boolean };
type SRResultEvent = { resultIndex: number; results: ArrayLike<SRResult> };
type SRErrorEvent = { error: string; message?: string };
interface SR {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: SRResultEvent) => void) | null;
  onerror: ((e: SRErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SRCtor = new () => SR;

function recognitionCtor(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

let blocked: SpeechErrorCode | null = null;

/**
 * Chromium browsers that expose the API but ship without Google's speech
 * service: every attempt fails with a "network" error, so don't offer it.
 * Arc and Vivaldi can't be told apart from Chrome; they're caught by that
 * error on the first attempt instead.
 */
function knownWithoutSpeechService(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { brave?: unknown };
  return Boolean(nav.brave) || /\bOPR\//.test(navigator.userAgent);
}

/**
 * Safari (any Apple WebKit browser): its recogniser and a getUserMedia
 * recording can't share the microphone, so a parallel recording leaves the
 * recogniser hearing silence. Callers skip the local copy here, as on phones.
 */
export function recognizerNeedsMicAlone(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const safari = /Safari\//.test(ua) && !/Chrome\/|Chromium\/|CriOS\/|FxiOS\/|Edg\/|OPR\//.test(ua);
  return safari || /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function browserRecognitionSupported(): boolean {
  if (blocked || recognitionCtor() === null) return false;
  if (knownWithoutSpeechService()) {
    blocked = "speech_service";
    return false;
  }
  return true;
}

/** Why browser feedback is off for this page, if it has been switched off. */
export function browserRecognitionBlockedReason(): SpeechErrorCode | null {
  return blocked;
}

/** Stop offering browser scoring for the rest of the page's life. */
export function blockBrowserRecognition(reason: SpeechErrorCode = "unsupported") {
  blocked = reason;
}

function mapError(error: string): SpeechErrorCode {
  switch (error) {
    case "not-allowed":
      return "denied";
    case "service-not-allowed":
    case "language-not-supported":
    case "audio-capture":
      return "unsupported";
    case "network":
      // The recogniser's cloud service, not our server: see `speech_service`.
      return "speech_service";
    default: // no-speech, aborted
      return "no_speech";
  }
}

export function recognizeInBrowser(opts: {
  referenceText: string;
  /** recogniser language; Dutch unless the Spanish track says otherwise */
  lang?: SpeechLang;
  onListening?: () => void;
}): { result: Promise<PronResult>; stop: () => void } {
  const lang = opts.lang ?? "nl-NL";
  const Ctor = recognitionCtor();
  if (!Ctor) {
    return { result: Promise.reject(new SpeechError("unsupported")), stop: () => {} };
  }

  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = false;
  // Interim results on: Safari often never marks its result final, so the
  // latest interim transcript is the fallback when no final one arrives.
  rec.interimResults = true;
  rec.maxAlternatives = 5;

  // One entry per final result segment; each holds that segment's alternatives.
  const segments: string[][] = [];
  // Latest transcript per result index, final or not: the fallback above.
  const interim: string[] = [];

  const result = new Promise<PronResult>((resolve, reject) => {
    let settled = false;
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    rec.onstart = () => opts.onListening?.();
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r[0]?.transcript) interim[i] = r[0].transcript;
        if (!r.isFinal) continue;
        const alts: string[] = [];
        for (let j = 0; j < r.length; j++) if (r[j]?.transcript) alts.push(r[j].transcript);
        if (alts.length) segments.push(alts);
      }
    };
    rec.onerror = (e) => {
      const code = mapError(e.error);
      if (code === "no_speech" && (segments.length > 0 || interim.some(Boolean))) return; // onend will score it
      settle(() => reject(new SpeechError(code, e.message)));
    };
    rec.onend = () =>
      settle(() => {
        if (segments.length === 0) {
          const heard = interim.filter(Boolean).join(" ").trim();
          if (!heard) {
            reject(new SpeechError("no_speech"));
            return;
          }
          segments.push([heard]);
        }
        // A single segment: try each alternative. Several: join the best of each.
        const candidates =
          segments.length === 1 ? segments[0] : [segments.map((alts) => alts[0]).join(" ")];
        let best: { pron: number; words: PronResult["words"]; heard: string } | null = null;
        for (const heard of candidates) {
          const scored = scoreAgainstReference(opts.referenceText, heard, lang.split("-")[0]);
          if (!best || scored.pron > best.pron) best = { ...scored, heard };
        }
        resolve({
          engine: "browser",
          pron: best!.pron,
          accuracy: best!.pron,
          fluency: null,
          completeness: null,
          words: best!.words,
          recognized: best!.heard,
        });
      });
  });

  try {
    rec.start();
  } catch {
    // start() throws if a previous session is still closing; onend/onerror
    // will not fire, so surface it as a retryable miss.
    return { result: Promise.reject(new SpeechError("no_speech")), stop: () => {} };
  }

  return {
    result,
    stop: () => {
      try {
        rec.stop();
      } catch {
        // already stopped
      }
    },
  };
}
