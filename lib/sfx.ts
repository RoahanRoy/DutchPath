import { useCallback, useSyncExternalStore } from "react";

/**
 * Answer sounds for exercise sessions: a bright rising chime for a right
 * answer, a soft low two-note tone for a wrong one.
 *
 * Synthesised with the Web Audio API, so there are no audio files to ship,
 * cache or version. iOS only lets audio start from a tap, so the first call
 * must come from a click handler (Check does); `primeSounds()` unlocks the
 * context early for answers that land a moment after the tap (matching).
 *
 * On by default; the choice lives in localStorage (`parley-sounds`) and is
 * switched on the You page. On iPhone the ring/silent switch mutes them.
 */

const KEY = "parley-sounds";
const listeners = new Set<() => void>();

let ctx: AudioContext | null = null;

function readOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** One soft note: a quick attack and an exponential fade, no clicks. */
function note(ac: AudioContext, freq: number, at: number, dur: number, type: OscillatorType, peak: number, glideTo?: number) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(at);
  osc.stop(at + dur + 0.03);
}

/** Unlocks audio from a tap, so a sound played a moment later is allowed. */
export function primeSounds() {
  if (readOn()) audio();
}

export function playCorrect() {
  if (!readOn()) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.01;
  // C6 then E6, with a faint octave above for sparkle.
  note(ac, 1046.5, t, 0.14, "sine", 0.16);
  note(ac, 1318.5, t + 0.085, 0.32, "sine", 0.15);
  note(ac, 2637, t + 0.085, 0.18, "sine", 0.025);
}

export function playWrong() {
  if (!readOn()) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.01;
  // Two low, falling notes: clearly "no", never harsh.
  note(ac, 247, t, 0.16, "triangle", 0.17, 233);
  note(ac, 185, t + 0.13, 0.3, "triangle", 0.17, 165);
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The Sounds switch on You. */
export function useSoundsOn() {
  const on = useSyncExternalStore(subscribe, readOn, () => true);
  const setOn = useCallback((next: boolean) => {
    try {
      localStorage.setItem(KEY, next ? "on" : "off");
    } catch {
      // Applies for this page view only.
    }
    listeners.forEach((l) => l());
    if (next) playCorrect();
  }, []);
  return { on, setOn };
}
