"use client";

import { useEffect, useRef, useState } from "react";
import type { Palette } from "@/lib/use-theme";
import { font } from "@/lib/use-theme";
import { Chip, Kicker, ghostButton, primaryButton, secondaryButton } from "@/components/ui/screen";
import { assessPronunciation } from "@/lib/speech/assess";
import { blockScoring, scoringBlocked } from "@/lib/speech/token";
import { LANGUAGES } from "@/lib/languages";
import {
  blockBrowserRecognition, browserRecognitionBlockedReason, browserRecognitionSupported, recognizeInBrowser,
} from "@/lib/speech/browser";
import {
  NORMAL_RATE, SLOW_RATE, speak, stopSpeaking, voiceStatus, warmVoices, type SpeechLang,
} from "@/lib/speech/voice";
import { SpeechError, type ItemOutcome, type PronResult, type SpeechErrorCode } from "@/lib/speech/types";

/**
 * One "say it" exercise: listen to the native version, say it, get per-word
 * feedback — or compare your recording with the native one by ear.
 *
 * Feedback engine, chosen per attempt, first available wins:
 *   1. azure   — Azure Pronunciation Assessment, only when the server has a key
 *   2. browser — the browser's free built-in speech recognition (Chrome, Edge,
 *                Safari): did a Dutch recogniser understand each word?
 *   3. self    — record, then play yours against the native version
 *
 * Native audio is the item's pre-generated file when it has one, otherwise
 * the device's own voice (free, nothing stored).
 *
 * Dutch by default; the Spanish track passes `lang="es-ES"`, which switches
 * the device voice, the recogniser and Azure to Spanish.
 *
 * Imports no Supabase client: the player that hosts it owns persistence and
 * gets the best attempt back through `onDone`.
 *
 * Privacy: scoring engines see the audio while you speak (consented once per
 * engine, remembered in localStorage); nothing is stored. The "play mine" clip
 * is an in-memory blob that never leaves the device.
 */

const CONSENT_KEY = "dp-speech-consent";
const SELF_CHECK_MAX_MS = 15_000;
const SCORED_MAX_MS = 20_000;

type Engine = "azure" | "browser" | "self";
type Phase = "idle" | "consent" | "starting" | "listening" | "scoring" | "result" | "selfcheck";
type Playing = "native" | "slow" | "mine" | null;

/** English name for a speech tag, from the language registry. */
function langName(lang: SpeechLang): string {
  return Object.values(LANGUAGES).find((l) => l.speech === lang)?.name ?? lang;
}

const messagesFor = (language: string): Record<SpeechErrorCode, string> => ({
  unconfigured: "Automatic feedback isn't available here. Compare your recording with the native one.",
  quota: "You've used today's scoring allowance. Compare by ear for now; it resets tomorrow.",
  unauthenticated: "Your session expired. Refresh the page to get scoring back.",
  network: "Feedback is unavailable right now (no connection?). Compare your recording with the native one.",
  speech_service:
    "Your browser couldn't reach its speech service. Arc, Brave, Opera and Vivaldi don't include one, and some VPNs or ad blockers block it. For word-by-word feedback, use Chrome, Edge or Safari. For now, compare your recording with the native one.",
  no_speech: "Didn't catch that. Tap the mic and say the phrase out loud.",
  denied: "Microphone access is blocked. Allow it in your browser settings and try again.",
  unsupported: `This browser can't check ${language} speech. Compare your recording with the native one. Chrome, Edge and Safari give word-by-word feedback.`,
});

const CONSENT_TEXT: Record<Exclude<Engine, "self">, string> = {
  azure:
    "To score your pronunciation, your voice is sent to Microsoft Azure Speech while you speak. It isn't stored, by us or for training. Only your scores are saved.",
  browser:
    "Feedback uses your browser's built-in speech recognition, so your voice goes to Google (Chrome, Edge) or Apple (Safari) while you speak. DutchPath doesn't receive or store it. Only your scores are saved.",
};

export function scoreTone(c: Palette, score: number) {
  if (score >= 80) return { fg: c.gr, bg: c.grSoft };
  if (score >= 60) return { fg: c.or, bg: c.orSoft };
  return { fg: c.rd, bg: c.rdSoft };
}

function verdict(r: PronResult): string {
  if (r.engine === "browser") {
    if (r.pron === 100) return "Perfectly understood";
    if (r.pron >= 80) return "Clearly understood";
    if (r.pron >= 60) return "Mostly understood";
    return "Hard to understand";
  }
  if (r.pron >= 90) return "Native-like!";
  if (r.pron >= 80) return "Very good";
  if (r.pron >= 60) return "Almost there";
  return "Keep practising";
}

function readConsent(engine: Engine): boolean {
  try {
    return (localStorage.getItem(CONSENT_KEY) ?? "").split(",").includes(engine);
  } catch {
    return false;
  }
}
function writeConsent(engine: Engine) {
  try {
    const have = (localStorage.getItem(CONSENT_KEY) ?? "").split(",").filter(Boolean);
    if (!have.includes(engine)) localStorage.setItem(CONSENT_KEY, [...have, engine].join(","));
  } catch {
    // Consent still holds for this page view.
  }
}

/**
 * Phone browsers hand the microphone to their speech recogniser exclusively,
 * so recording alongside it can silence one or the other. On mobile the
 * browser engine runs alone (no "play mine"); desktop does both.
 */
function isMobile(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function PronunciationRecorder({
  c,
  referenceText,
  translation,
  audioUrl,
  audioSlowUrl,
  azureEnabled,
  miscue = false,
  hideText = false,
  minScore = 0,
  continueLabel = "Next",
  autoPlay = false,
  lang = "nl-NL",
  onDone,
}: {
  c: Palette;
  referenceText: string;
  translation?: string;
  /** pre-generated native audio; when null the device's own voice is used */
  audioUrl: string | null;
  audioSlowUrl: string | null;
  /** the server has an Azure key — prefer Azure scoring */
  azureEnabled: boolean;
  miscue?: boolean;
  /** "from memory": keep the Dutch hidden until after the attempt */
  hideText?: boolean;
  /** best score required to continue; below it the learner gets Retry / Skip */
  minScore?: number;
  continueLabel?: string;
  autoPlay?: boolean;
  /** the language being spoken; Dutch unless the Spanish track says otherwise */
  lang?: SpeechLang;
  onDone: (outcome: ItemOutcome) => void;
}) {
  const MESSAGES = messagesFor(langName(lang));
  const [phase, setPhase] = useState<Phase>("idle");
  const [best, setBest] = useState<PronResult | null>(null);
  const [last, setLast] = useState<PronResult | null>(null);
  const [tries, setTries] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [mineUrl, setMineUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState<Playing>(null);
  const [consentFor, setConsentFor] = useState<Exclude<Engine, "self">>("browser");
  // Native playback is possible with a file, or a device voice for `lang`.
  const [voiceOk, setVoiceOk] = useState(true);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mineUrlRef = useRef<string | null>(null);
  const engineRef = useRef<Engine>("self");
  const stopEngineRef = useRef<(() => void) | null>(null);
  const playGenRef = useRef(0);

  const hasNative = !!audioUrl || voiceOk;

  /* ── playback ── */
  const stopPlayback = () => {
    playGenRef.current++;
    audioRef.current?.pause();
    stopSpeaking();
    setPlaying(null);
  };

  const play = (kind: Exclude<Playing, null>) => {
    if (playing === kind) {
      stopPlayback();
      return;
    }
    stopPlayback();
    const gen = playGenRef.current;
    const finished = () => {
      if (playGenRef.current === gen) setPlaying(null);
    };

    const fileSrc = kind === "native" ? audioUrl : kind === "slow" ? audioSlowUrl ?? audioUrl : mineUrlRef.current;
    if (kind !== "mine" && !fileSrc) {
      setPlaying(kind);
      void speak(referenceText, { lang, rate: kind === "slow" ? SLOW_RATE : NORMAL_RATE }).then(finished);
      return;
    }
    const el = audioRef.current;
    if (!el || !fileSrc) return;
    el.src = fileSrc;
    el.currentTime = 0;
    // A file for "slow" that is really the normal one gets slowed down here.
    el.playbackRate = kind === "slow" && !audioSlowUrl ? SLOW_RATE : 1;
    setPlaying(kind);
    el.onended = finished;
    el.play().catch(finished);
  };

  useEffect(() => {
    const el = new Audio();
    el.preload = "auto";
    audioRef.current = el;

    let cancelled = false;
    void warmVoices(lang).then(() => {
      if (cancelled) return;
      const ok = voiceStatus(lang) !== "none";
      setVoiceOk(ok);
      if (autoPlay && (audioUrl || ok)) play("native");
    });

    return () => {
      cancelled = true;
      el.pause();
      stopSpeaking();
      stopEngineRef.current?.();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (timerRef.current) clearTimeout(timerRef.current);
      if (mineUrlRef.current) URL.revokeObjectURL(mineUrlRef.current);
    };
    // Mount-only: the parent remounts this component per item via `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── capture ── */
  const startLocalRecording = (stream: MediaStream) => {
    if (typeof MediaRecorder === "undefined") return;
    try {
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        if (blob.size === 0) return;
        if (mineUrlRef.current) URL.revokeObjectURL(mineUrlRef.current);
        const url = URL.createObjectURL(blob);
        mineUrlRef.current = url;
        setMineUrl(url);
      };
      rec.start();
      recorderRef.current = rec;
    } catch {
      recorderRef.current = null;
    }
  };

  const endCapture = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    stopEngineRef.current = null;
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const pickEngine = (): Engine => {
    if (azureEnabled && !scoringBlocked()) return "azure";
    if (browserRecognitionSupported()) return "browser";
    return "self";
  };

  /** Opens the mic for local recording; false (with a message) if refused. */
  const openMic = async (): Promise<boolean> => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMessage(MESSAGES.unsupported);
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });
      streamRef.current = stream;
      startLocalRecording(stream);
      return true;
    } catch (e) {
      const name = (e as { name?: string })?.name;
      setMessage(name === "NotAllowedError" || name === "SecurityError" ? MESSAGES.denied : MESSAGES.unsupported);
      return false;
    }
  };

  const start = async () => {
    setMessage(null);
    stopPlayback();

    const engine = pickEngine();
    if (engine !== "self" && !readConsent(engine)) {
      setConsentFor(engine);
      setPhase("consent");
      return;
    }
    engineRef.current = engine;
    setPhase("starting");

    // Browser engine on a phone: the recogniser owns the mic, no local copy.
    const needsMic = !(engine === "browser" && isMobile());
    if (needsMic && !(await openMic())) {
      setPhase("idle");
      return;
    }

    if (engine === "self") {
      // A browser known to lack a speech service was just ruled out: say why,
      // once, instead of silently dropping to compare-by-ear.
      if (tries === 0 && browserRecognitionBlockedReason() === "speech_service" && !(azureEnabled && !scoringBlocked())) {
        setMessage(MESSAGES.speech_service);
      }
      setPhase("listening");
      timerRef.current = setTimeout(stop, SELF_CHECK_MAX_MS);
      return;
    }

    timerRef.current = setTimeout(stop, SCORED_MAX_MS);
    const onListening = () => setPhase((p) => (p === "starting" ? "listening" : p));
    try {
      const session =
        engine === "azure"
          ? assessPronunciation({ referenceText, stream: streamRef.current!, miscue, lang, onListening })
          : recognizeInBrowser({ referenceText, lang, onListening });
      stopEngineRef.current = session.stop;
      const result = await session.result;
      endCapture();
      setTries((n) => n + 1);
      setLast(result);
      setBest((b) => (!b || result.pron > b.pron ? result : b));
      setPhase("result");
    } catch (e) {
      endCapture();
      const code: SpeechErrorCode = e instanceof SpeechError ? e.code : "network";
      if (code === "no_speech") {
        setMessage(MESSAGES.no_speech);
        setPhase("idle");
        return;
      }
      if (code === "denied") {
        setMessage(MESSAGES.denied);
        setPhase("idle");
        return;
      }
      // Don't keep asking an engine that can't work here.
      if (engine === "azure" && (code === "unconfigured" || code === "quota")) blockScoring(code);
      if (engine === "browser" && (code === "unsupported" || code === "speech_service")) blockBrowserRecognition(code);
      setMessage(MESSAGES[code]);
      setTries((n) => n + 1);
      setPhase("selfcheck");
    }
  };

  // Ends the utterance. With a scoring engine this asks it to finalise what it
  // heard (the result then arrives through `start`); in self mode it is the
  // whole attempt.
  function stop() {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    if (engineRef.current === "self") {
      endCapture();
      setTries((n) => n + 1);
      setPhase("selfcheck");
      return;
    }
    setPhase("scoring");
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
    stopEngineRef.current?.();
  }

  const retry = () => {
    setMessage(null);
    setPhase("idle");
  };

  const finishScored = () => {
    if (best) onDone({ scored: true, result: best, tries });
  };
  const finishUnscored = () => onDone({ scored: false, tries });

  /* ── render ── */
  const listeningNow = phase === "listening";
  const busy = phase === "starting" || phase === "scoring";
  const showText = !hideText || phase === "result" || phase === "selfcheck";
  const canContinue = best ? best.pron >= minScore : false;
  // Once feedback has been switched off for this page (it failed, or this
  // browser can't do it), later items say so quietly instead of re-failing.
  const offReason = phase === "idle" && !message && tries === 0 && !(azureEnabled && !scoringBlocked())
    ? browserRecognitionBlockedReason()
    : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* ── The sentence ── */}
      <div style={{ textAlign: "center", minHeight: 70 }}>
        {phase === "result" && last ? (
          <ScoredWords c={c} referenceText={referenceText} result={last} />
        ) : showText ? (
          <div style={{ fontFamily: font.body, fontSize: 28, lineHeight: 1.25, color: c.ink }}>
            {referenceText}
          </div>
        ) : (
          <div style={{ fontFamily: font.headline, fontSize: 14, fontWeight: 600, color: c.ink45, padding: "14px 0" }}>
            <span className="mso" style={{ fontSize: 18, verticalAlign: "-4px", marginRight: 6 }}>visibility_off</span>
            Say it from memory
          </div>
        )}
        {translation && showText && (
          <div style={{ fontSize: 13.5, color: c.ink45, marginTop: 8 }}>{translation}</div>
        )}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
        {hasNative && (
          <>
            <PlayPill c={c} icon="volume_up" label="Native" active={playing === "native"} onClick={() => play("native")} />
            <PlayPill c={c} icon="slow_motion_video" label="Slow" active={playing === "slow"} onClick={() => play("slow")} />
          </>
        )}
        {mineUrl && <PlayPill c={c} icon="person" label="Mine" active={playing === "mine"} onClick={() => play("mine")} />}
      </div>
      {!hasNative && (
        <div style={{ fontSize: 11.5, color: c.ink45, textAlign: "center", marginTop: -10 }}>
          This device has no {langName(lang)} voice installed, so there&apos;s no audio to listen to.
        </div>
      )}

      {/* ── Consent (first use of each engine) ── */}
      {phase === "consent" && (
        <div className="fm-fade-up" style={{ background: c.coSoft, borderRadius: 16, padding: 16 }}>
          <Kicker c={c} color={c.coInk} style={{ marginBottom: 8 }}>Before you start</Kicker>
          <div style={{ fontSize: 13.5, lineHeight: 1.5, color: c.ink }}>{CONSENT_TEXT[consentFor]}</div>
          <div style={{ display: "flex", gap: 9, marginTop: 14 }}>
            <button
              type="button"
              onClick={() => { writeConsent(consentFor); void start(); }}
              style={primaryButton(c, { compact: true })}
            >
              OK, let&apos;s go
            </button>
            <button
              type="button"
              onClick={() => {
                blockScoring("unconfigured");
                blockBrowserRecognition("unconfigured");
                setPhase("idle");
                setMessage("Feedback is off. You'll compare your recording with the native one.");
              }}
              style={secondaryButton(c, { compact: true })}
            >
              Compare by ear
            </button>
          </div>
        </div>
      )}

      {/* ── Mic ── */}
      {(phase === "idle" || phase === "starting" || phase === "listening" || phase === "scoring") && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            onClick={listeningNow ? stop : start}
            disabled={busy}
            aria-label={listeningNow ? "Stop recording" : "Start recording"}
            className={listeningNow ? "dp-glow" : "tap-shrink"}
            style={{
              width: 76, height: 76, borderRadius: 9999, border: "none",
              background: listeningNow ? c.rd : c.co,
              cursor: busy ? "wait" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 10px 28px rgba(43,74,226,.28)",
              opacity: busy ? 0.7 : 1,
            }}
          >
            <span className="mso mso-fill" style={{ fontSize: 34, color: "#fff" }}>
              {listeningNow ? "stop" : busy ? "hourglass_top" : "mic"}
            </span>
          </button>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: listeningNow ? c.rd : c.ink45 }}>
            {phase === "starting"
              ? "Getting ready…"
              : phase === "scoring"
                ? "Checking…"
                : listeningNow
                  ? "Listening. Speak now, tap to stop."
                  : tries > 0
                    ? "Tap to try again"
                    : "Tap and say it out loud"}
          </div>
        </div>
      )}

      {offReason && offReason !== "unconfigured" && (
        <div style={{ fontSize: 11.5, color: c.ink45, textAlign: "center", marginTop: -8 }}>
          {offReason === "speech_service"
            ? "Word feedback isn't available in this browser (try Chrome, Edge or Safari). Compare by ear."
            : "Word feedback is off on this page. Compare by ear."}
        </div>
      )}

      {message && phase !== "consent" && (
        <div style={{ fontSize: 12.5, lineHeight: 1.45, color: c.ink70, background: c.sunk, borderRadius: 12, padding: "10px 12px", textAlign: "center" }}>
          {message}
        </div>
      )}

      {/* ── Scored result ── */}
      {phase === "result" && last && (
        <div className="fm-fade-up" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, justifyContent: "center" }}>
            <ScoreRing c={c} score={last.pron} />
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: scoreTone(c, last.pron).fg }}>{verdict(last)}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {last.engine === "azure" ? (
                  <>
                    <Chip fg={c.ink70} bg={c.sunk}>Accuracy {last.accuracy}</Chip>
                    {last.fluency !== null && <Chip fg={c.ink70} bg={c.sunk}>Fluency {last.fluency}</Chip>}
                    {miscue && last.completeness !== null && <Chip fg={c.ink70} bg={c.sunk}>Complete {last.completeness}</Chip>}
                  </>
                ) : (
                  <Chip fg={c.ink70} bg={c.sunk}>
                    {last.words.filter((w) => w.accuracy === 100).length} of {last.words.length} words understood
                  </Chip>
                )}
              </div>
            </div>
          </div>
          {last.engine === "browser" && last.pron < 100 && last.recognized && (
            <div style={{ fontSize: 12.5, color: c.ink70, textAlign: "center" }}>
              Heard: <span style={{ fontFamily: font.body, fontSize: 15, color: c.ink }}>&ldquo;{last.recognized}&rdquo;</span>
            </div>
          )}
          {last.words.some((w) => w.accuracy < 60 && w.errorType !== "Insertion") && (
            <div style={{ fontSize: 12.5, color: c.ink70, textAlign: "center" }}>
              {hasNative ? "Play the slow version and focus on the " : "Focus on the "}
              <strong style={{ color: c.rd }}>red</strong> words.
            </div>
          )}
          <div style={{ display: "flex", gap: 9 }}>
            <button type="button" onClick={retry} style={secondaryButton(c, { compact: true })}>
              Try again
            </button>
            {canContinue ? (
              <button type="button" onClick={finishScored} style={primaryButton(c, { compact: true })}>
                {continueLabel}
              </button>
            ) : (
              <button type="button" onClick={finishScored} style={{ ...ghostButton(c), flex: "none", padding: "0 14px" }}>
                Skip
              </button>
            )}
          </div>
          {best && best !== last && (
            <div style={{ fontSize: 11.5, color: c.ink45, textAlign: "center" }}>Best so far: {best.pron}</div>
          )}
        </div>
      )}

      {/* ── Self-compare ── */}
      {phase === "selfcheck" && (
        <div className="fm-fade-up" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 13, color: c.ink70, textAlign: "center" }}>
            {mineUrl
              ? "Play yours, then the native version. How close is it?"
              : "Listen to the native version and say it along with it."}
          </div>
          <div style={{ display: "flex", gap: 9 }}>
            <button type="button" onClick={retry} style={secondaryButton(c, { compact: true })}>
              Try again
            </button>
            <button type="button" onClick={finishUnscored} style={primaryButton(c, { compact: true })}>
              {continueLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── pieces ── */

function PlayPill({
  c, icon, label, active, onClick,
}: { c: Palette; icon: string; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap-shrink"
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        border: `1px solid ${active ? c.co : c.line}`,
        background: active ? c.coSoft : c.card,
        color: active ? c.co : c.ink70,
        borderRadius: 9999, padding: "8px 13px",
        fontFamily: font.headline, fontSize: 12.5, fontWeight: 600,
        cursor: "pointer",
      }}
    >
      <span className="mso mso-fill" style={{ fontSize: 17 }}>{active ? "stop_circle" : icon}</span>
      {label}
    </button>
  );
}

export function ScoreRing({ c, score, size = 64 }: { c: Palette; score: number; size?: number }) {
  const stroke = 6;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const tone = scoreTone(c, score);
  return (
    <div className="dp-pop" style={{ position: "relative", width: size, height: size, flex: "none" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c.sunk} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={tone.fg} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={circ * (1 - Math.max(0, Math.min(100, score)) / 100)}
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <div
        style={{
          position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
          fontFamily: font.body, fontSize: size * 0.38, color: c.ink,
        }}
        aria-label={`Score ${score} out of 100`}
      >
        {score}
      </div>
    </div>
  );
}

/**
 * The reference sentence with each word coloured by its score. Engines return
 * normalised words (lower-case, no punctuation); when they line up one-to-one
 * with the reference tokens we show the original spelling.
 */
function ScoredWords({ c, referenceText, result }: { c: Palette; referenceText: string; result: PronResult }) {
  const tokens = referenceText.split(/\s+/).filter(Boolean);
  const scored = result.words.filter((w) => w.errorType !== "Insertion");
  const aligned = scored.length === tokens.length;
  const display = aligned ? tokens : scored.map((w) => w.word);

  return (
    <div style={{ fontFamily: font.body, fontSize: 28, lineHeight: 1.35 }}>
      {scored.map((w, i) => {
        const omitted = w.errorType === "Omission";
        const tone = omitted ? { fg: c.rd } : scoreTone(c, w.accuracy);
        return (
          <span key={i}>
            <span
              title={omitted ? "Not heard" : result.engine === "browser" ? (w.accuracy === 100 ? "Understood" : "Not understood") : `${w.accuracy}`}
              style={{
                color: tone.fg,
                textDecoration: omitted ? "line-through" : "none",
                textDecorationThickness: 2,
                opacity: omitted ? 0.7 : 1,
              }}
            >
              {display[i]}
            </span>
            {i < scored.length - 1 ? " " : ""}
          </span>
        );
      })}
      {scored.length === 0 && <span style={{ color: c.ink45 }}>{referenceText}</span>}
    </div>
  );
}
