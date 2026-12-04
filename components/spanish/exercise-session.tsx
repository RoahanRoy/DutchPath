"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { font, type Palette } from "@/lib/use-theme";
import { GlassHeader, Kicker, ProgressBar, primaryButton, ghostButton, optionRow } from "@/components/ui/screen";
import { PronunciationRecorder } from "@/components/speaking/pronunciation-recorder";
import { NORMAL_RATE, SLOW_RATE, speak, stopSpeaking } from "@/lib/speech/voice";
import { GRADED, checkBuild, checkTyped, type Exercise, type ExerciseResult } from "@/lib/spanish/exercises";

/**
 * Runs one Spanish session (a lesson or a review): a queue of exercises with
 * a Duolingo-style feedback bar. A graded exercise answered wrongly is queued
 * again at the end (at most twice), but only its first try counts toward the
 * results handed to `onFinish`.
 *
 * Imports no Supabase client: the player that hosts it owns persistence.
 */

const MAX_RETRIES = 2;
const ACCENTS = ["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"];

type Feedback = { correct: boolean; note?: string; solution?: string };

export function ExerciseSession({
  c,
  exercises,
  backHref,
  azureEnabled,
  voiceOk,
  onFinish,
}: {
  c: Palette;
  exercises: Exercise[];
  backHref: string;
  azureEnabled: boolean;
  /** the device has a Spanish voice; otherwise audio buttons are hidden */
  voiceOk: boolean;
  onFinish: (results: ExerciseResult[]) => void;
}) {
  const [queue, setQueue] = useState<Exercise[]>(exercises);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [speakOff, setSpeakOff] = useState(false);
  // Build / type drafts live here so the sticky footer can submit them.
  const [picked, setPicked] = useState<number[]>([]);
  const [typed, setTyped] = useState("");
  const [chosen, setChosen] = useState<number | null>(null);

  const resultsRef = useRef<Record<string, ExerciseResult>>({});
  const retriesRef = useRef<Record<string, number>>({});
  const finishedRef = useRef(false);

  const ex = queue[index];

  useEffect(() => () => stopSpeaking(), []);

  const say = (text: string, slow = false) => {
    if (!voiceOk) return;
    void speak(text, { lang: "es-ES", rate: slow ? SLOW_RATE : NORMAL_RATE });
  };

  /** Moves past `from`, skipping speaking items once the learner opted out. */
  const advance = (q: Exercise[], from: number, noSpeak: boolean) => {
    stopSpeaking();
    let next = from + 1;
    while (next < q.length && noSpeak && q[next].kind === "speak") next++;
    setFeedback(null);
    setPicked([]);
    setTyped("");
    setChosen(null);
    if (next >= q.length) {
      if (finishedRef.current) return;
      finishedRef.current = true;
      onFinish(Object.values(resultsRef.current));
      return;
    }
    setIndex(next);
  };

  const answer = (correct: boolean, extra: Omit<Feedback, "correct"> = {}) => {
    if (!ex || feedback) return;
    if (GRADED.has(ex.kind) && !resultsRef.current[ex.id]) {
      resultsRef.current[ex.id] = {
        id: ex.id,
        kind: ex.kind,
        correct,
        wordKey: "wordKey" in ex ? ex.wordKey : undefined,
      };
    }
    setFeedback({ correct, ...extra });
  };

  const continueOn = () => {
    if (!ex) return;
    let q = queue;
    if (feedback && !feedback.correct && (retriesRef.current[ex.id] ?? 0) < MAX_RETRIES) {
      retriesRef.current[ex.id] = (retriesRef.current[ex.id] ?? 0) + 1;
      q = [...queue, ex];
      setQueue(q);
    }
    advance(q, index, speakOff);
  };

  const submit = () => {
    if (!ex || feedback) return;
    if (ex.kind === "build") {
      const words = picked.map((i) => ex.tiles[i]);
      answer(checkBuild(words, ex.answer), { solution: ex.answer });
    } else if (ex.kind === "type") {
      const v = checkTyped(typed, ex.accepted);
      answer(v.correct, { note: v.note, solution: v.correct ? undefined : ex.answer });
    }
  };

  // Enter continues after feedback (typing handles its own Enter to submit).
  const continueRef = useRef(continueOn);
  useEffect(() => {
    continueRef.current = continueOn;
  });
  useEffect(() => {
    if (!feedback) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        continueRef.current();
      }
    };
    // Defer so the Enter that submitted doesn't also continue.
    const t = setTimeout(() => window.addEventListener("keydown", onKey), 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [feedback]);

  if (!ex) return null;

  const pct = (index / queue.length) * 100;
  const fb = feedback
    ? feedback.correct
      ? { bg: c.grSoft, fg: c.gr, icon: "check_circle", title: feedback.note ? "Correct" : pickPraise(index) }
      : { bg: c.rdSoft, fg: c.rd, icon: "cancel", title: "Not quite" }
    : null;

  const canSubmit = ex.kind === "build" ? picked.length > 0 : ex.kind === "type" ? typed.trim().length > 0 : false;

  return (
    <>
      <GlassHeader
        c={c}
        back={backHref}
        closeIcon
        center={<ProgressBar c={c} pct={pct} />}
        trailing={
          <span style={{ fontSize: 11.5, fontWeight: 600, color: c.ink45, flex: "none" }}>
            {Math.min(index + 1, queue.length)}/{queue.length}
          </span>
        }
      />

      <div key={`${ex.id}-${index}`} className="fm-fade-up" style={{ padding: "22px 20px 16px", flex: 1, display: "flex", flexDirection: "column", gap: 16 }}>
        {ex.kind === "intro" && <IntroCard c={c} ex={ex} voiceOk={voiceOk} say={say} />}

        {ex.kind === "choose" && (
          <>
            <Kicker c={c}>{ex.from === "es" ? "What does this mean?" : "How do you say this in Spanish?"}</Kicker>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {ex.from === "es" && voiceOk && <SpeakerButton c={c} onClick={() => say(ex.prompt)} autoPlay={() => say(ex.prompt)} />}
              <div style={{ fontFamily: font.body, fontSize: 26, lineHeight: 1.25, color: c.ink }}>{ex.prompt}</div>
            </div>
            <Options
              c={c}
              options={ex.options}
              answer={ex.answer}
              chosen={chosen}
              locked={!!feedback}
              serif={ex.from === "en"}
              onPick={(i) => {
                setChosen(i);
                if (ex.from === "en") say(ex.options[i]);
                answer(i === ex.answer, { solution: ex.options[ex.answer] });
              }}
            />
          </>
        )}

        {ex.kind === "listen" && (
          <>
            <Kicker c={c}>Tap what you hear</Kicker>
            <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "center", padding: "6px 0 4px" }}>
              <SpeakerButton c={c} size={72} onClick={() => say(ex.audio)} autoPlay={() => say(ex.audio)} />
              <button type="button" onClick={() => say(ex.audio, true)} aria-label="Play slowly" className="tap-shrink" style={roundBtn(c, 48)}>
                <span className="mso" style={{ fontSize: 22, color: c.co }}>slow_motion_video</span>
              </button>
            </div>
            <Options
              c={c}
              options={ex.options}
              answer={ex.answer}
              chosen={chosen}
              locked={!!feedback}
              serif
              onPick={(i) => {
                setChosen(i);
                answer(i === ex.answer, { solution: `${ex.audio} = ${ex.translation}` });
              }}
            />
          </>
        )}

        {ex.kind === "build" && (
          <BuildEx
            c={c}
            ex={ex}
            picked={picked}
            locked={!!feedback}
            onPick={(i) => {
              setPicked((p) => [...p, i]);
              say(ex.tiles[i]);
            }}
            onUnpick={(pos) => setPicked((p) => p.filter((_, k) => k !== pos))}
          />
        )}

        {ex.kind === "type" && (
          <TypeEx c={c} ex={ex} value={typed} onChange={setTyped} locked={!!feedback} onSubmit={submit} />
        )}

        {ex.kind === "match" && (
          <MatchEx c={c} ex={ex} locked={!!feedback} say={say} onDone={(mistakes) => answer(mistakes === 0, mistakes > 0 ? { note: `${mistakes} wrong ${mistakes === 1 ? "pair" : "pairs"} along the way` } : {})} />
        )}

        {ex.kind === "speak" && (
          <>
            <Kicker c={c} style={{ textAlign: "center" }}>Say it out loud</Kicker>
            <PronunciationRecorder
              key={`${ex.id}-${index}`}
              c={c}
              lang="es-ES"
              referenceText={ex.es}
              translation={ex.en}
              audioUrl={null}
              audioSlowUrl={null}
              azureEnabled={azureEnabled}
              autoPlay
              continueLabel="Continue"
              onDone={() => advance(queue, index, speakOff)}
            />
            <button
              type="button"
              onClick={() => {
                setSpeakOff(true);
                advance(queue, index, true);
              }}
              style={{ ...ghostButton(c), alignSelf: "center" }}
            >
              Can&apos;t speak now
            </button>
          </>
        )}
      </div>

      {/* ── Sticky footer: check / continue / feedback ── */}
      {ex.kind !== "speak" && (
        <div
          className={fb ? "dp-sheet" : "dp-glass"}
          style={{
            position: "sticky",
            bottom: 0,
            zIndex: 30,
            background: fb ? fb.bg : undefined,
            borderTop: `1px solid ${c.line2}`,
            padding: "16px 20px calc(var(--app-safe-bottom, 0px) + 20px)",
          }}
        >
          {fb && feedback ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 11, marginBottom: 10 }}>
                <span style={{ width: 34, height: 34, flex: "none", borderRadius: 9999, background: fb.fg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span className="mso mso-fill" style={{ fontSize: 19, color: "#fff" }}>{fb.icon}</span>
                </span>
                <span style={{ fontSize: 16, fontWeight: 600, color: fb.fg }}>{fb.title}</span>
              </div>
              {feedback.note && (
                <div style={{ fontSize: 13.5, lineHeight: 1.5, color: c.ink70, marginBottom: 8 }}>{feedback.note}</div>
              )}
              {!feedback.correct && feedback.solution && (
                <div style={{ marginBottom: 12 }}>
                  <Kicker c={c} color={fb.fg} style={{ marginBottom: 4 }}>Correct answer</Kicker>
                  <div style={{ fontFamily: font.body, fontSize: 18, lineHeight: 1.4, color: c.ink }}>{feedback.solution}</div>
                </div>
              )}
              <button type="button" onClick={continueOn} style={{ ...primaryButton(c, { compact: true }), background: fb.fg, boxShadow: "none", fontSize: 16, padding: "16px 0" }}>
                Continue
              </button>
            </>
          ) : ex.kind === "intro" ? (
            <button type="button" onClick={() => advance(queue, index, speakOff)} style={{ ...primaryButton(c), fontSize: 16, padding: "16px 0" }}>
              Got it
            </button>
          ) : ex.kind === "build" || ex.kind === "type" ? (
            <button type="button" onClick={submit} disabled={!canSubmit} style={{ ...primaryButton(c, { disabled: !canSubmit }), fontSize: 16, padding: "16px 0" }}>
              Check
            </button>
          ) : (
            <div style={{ fontSize: 13, fontWeight: 600, color: c.ink45, textAlign: "center", padding: "6px 0" }}>
              {ex.kind === "match" ? "Tap a Spanish word, then its meaning" : "Choose an answer"}
            </div>
          )}
        </div>
      )}
    </>
  );
}

const PRAISE = ["¡Muy bien!", "¡Perfecto!", "¡Excelente!", "¡Eso es!", "¡Genial!"];
function pickPraise(i: number) {
  return PRAISE[i % PRAISE.length];
}

/* ── pieces ── */

function roundBtn(c: Palette, size: number): CSSProperties {
  return {
    width: size, height: size, flex: "none", borderRadius: 9999,
    border: `1px solid ${c.line}`, background: c.card, cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center", padding: 0,
  };
}

/** A speaker button; plays once on mount when `autoPlay` is given. */
function SpeakerButton({ c, onClick, autoPlay, size = 44 }: { c: Palette; onClick: () => void; autoPlay?: () => void; size?: number }) {
  const playRef = useRef(autoPlay);
  useEffect(() => {
    const t = setTimeout(() => playRef.current?.(), 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Play audio"
      className="tap-shrink"
      style={{ ...roundBtn(c, size), background: c.co, border: "none", boxShadow: "0 8px 22px rgba(43,74,226,.25)" }}
    >
      <span className="mso mso-fill" style={{ fontSize: size * 0.48, color: "#fff" }}>volume_up</span>
    </button>
  );
}

function IntroCard({ c, ex, voiceOk, say }: { c: Palette; ex: Extract<Exercise, { kind: "intro" }>; voiceOk: boolean; say: (t: string, slow?: boolean) => void }) {
  const w = ex.word;
  return (
    <>
      <Kicker c={c} color={c.or}>New word</Kicker>
      <div style={{ background: c.card, border: `1px solid ${c.line2}`, borderRadius: 22, padding: "28px 20px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <div style={{ fontFamily: font.body, fontSize: 38, lineHeight: 1.15, color: c.ink }}>{w.es}</div>
        <div style={{ fontSize: 16, color: c.ink70 }}>{w.en}</div>
        {voiceOk && (
          <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
            <SpeakerButton c={c} onClick={() => say(w.es)} autoPlay={() => say(w.es)} />
            <button type="button" onClick={() => say(w.es, true)} aria-label="Play slowly" className="tap-shrink" style={roundBtn(c, 44)}>
              <span className="mso" style={{ fontSize: 21, color: c.co }}>slow_motion_video</span>
            </button>
          </div>
        )}
      </div>
      {w.note && (
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, lineHeight: 1.5, color: c.orInk, background: c.orSoft, borderRadius: 12, padding: "10px 12px" }}>
          <span className="mso" style={{ fontSize: 16, flex: "none", marginTop: 1 }}>lightbulb</span>
          <span>{rich(w.note)}</span>
        </div>
      )}
    </>
  );
}

function Options({
  c, options, answer, chosen, locked, serif, onPick,
}: {
  c: Palette; options: string[]; answer: number; chosen: number | null; locked: boolean; serif?: boolean; onPick: (i: number) => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
      {options.map((o, i) => {
        const state = locked
          ? i === answer ? "correct" : i === chosen ? "wrong" : "disabled"
          : "idle";
        return (
          <button
            key={i}
            type="button"
            disabled={locked}
            onClick={() => onPick(i)}
            className={locked ? undefined : "tap-shrink"}
            style={optionRow(c, state)}
          >
            <span style={{ width: 24, height: 24, flex: "none", borderRadius: 7, border: `1.5px solid ${c.line}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11.5, fontWeight: 700, color: c.ink45 }}>
              {i + 1}
            </span>
            <span style={{ flex: 1, fontFamily: serif ? font.body : font.headline, fontSize: serif ? 17.5 : 15.5, lineHeight: 1.35, color: c.ink }}>{o}</span>
            {state === "correct" && <span className="mso mso-fill" style={{ fontSize: 19, color: c.gr }}>check_circle</span>}
            {state === "wrong" && <span className="mso mso-fill" style={{ fontSize: 19, color: c.rd }}>cancel</span>}
          </button>
        );
      })}
    </div>
  );
}

function tileStyle(c: Palette, used: boolean): CSSProperties {
  return {
    padding: "10px 14px", borderRadius: 13, fontSize: 17, fontFamily: font.body,
    border: `1.5px solid ${used ? c.line2 : c.line}`,
    borderBottomWidth: used ? 1.5 : 3,
    background: used ? c.sunk : c.card,
    color: used ? "transparent" : c.ink,
    cursor: used ? "default" : "pointer",
  };
}

function BuildEx({
  c, ex, picked, locked, onPick, onUnpick,
}: {
  c: Palette;
  ex: Extract<Exercise, { kind: "build" }>;
  picked: number[];
  locked: boolean;
  onPick: (tileIndex: number) => void;
  onUnpick: (position: number) => void;
}) {
  return (
    <>
      <Kicker c={c}>Write this in Spanish</Kicker>
      <div style={{ fontFamily: font.body, fontSize: 24, lineHeight: 1.3, color: c.ink }}>{ex.en}</div>
      <div
        style={{
          minHeight: 110, borderTop: `1.5px solid ${c.line}`, borderBottom: `1.5px solid ${c.line}`,
          padding: "12px 0", display: "flex", flexWrap: "wrap", gap: 8, alignContent: "flex-start",
        }}
      >
        {picked.map((ti, pos) => (
          <button key={`${ti}-${pos}`} type="button" disabled={locked} onClick={() => onUnpick(pos)} className={locked ? undefined : "tap-shrink"} style={tileStyle(c, false)}>
            {ex.tiles[ti]}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", paddingTop: 4 }}>
        {ex.tiles.map((t, i) => {
          const used = picked.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={used || locked}
              onClick={() => onPick(i)}
              className={used || locked ? undefined : "tap-shrink"}
              aria-hidden={used}
              style={tileStyle(c, used)}
            >
              {t}
            </button>
          );
        })}
      </div>
    </>
  );
}

function TypeEx({
  c, ex, value, onChange, locked, onSubmit,
}: {
  c: Palette;
  ex: Extract<Exercise, { kind: "type" }>;
  value: string;
  onChange: (v: string) => void;
  locked: boolean;
  onSubmit: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const insert = (ch: string) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + ch + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + ch.length, start + ch.length);
    });
  };

  return (
    <>
      <Kicker c={c}>Type it in Spanish</Kicker>
      <div style={{ fontFamily: font.body, fontSize: 26, lineHeight: 1.25, color: c.ink }}>{ex.en}</div>
      <input
        ref={inputRef}
        value={value}
        disabled={locked}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !locked) {
            e.preventDefault();
            onSubmit();
          }
        }}
        lang="es"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        placeholder="En español…"
        aria-label="Your answer in Spanish"
        style={{
          width: "100%", fontFamily: font.body, fontSize: 21, color: c.ink,
          background: c.card, border: `1.5px solid ${c.line}`, borderRadius: 15,
          padding: "14px 16px", outline: "none",
        }}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {ACCENTS.map((ch) => (
          <button
            key={ch}
            type="button"
            disabled={locked}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insert(ch)}
            className="tap-shrink"
            style={{
              minWidth: 38, height: 38, borderRadius: 10, border: `1px solid ${c.line}`,
              background: c.card, color: c.ink, fontFamily: font.body, fontSize: 17, cursor: "pointer",
            }}
          >
            {ch}
          </button>
        ))}
      </div>
    </>
  );
}

function MatchEx({
  c, ex, locked, say, onDone,
}: {
  c: Palette;
  ex: Extract<Exercise, { kind: "match" }>;
  locked: boolean;
  say: (t: string) => void;
  onDone: (mistakes: number) => void;
}) {
  // Column orders are fixed for the life of the exercise (it remounts per item).
  const [left] = useState(() => shuffled(ex.pairs.map((_, i) => i)));
  const [right] = useState(() => shuffled(ex.pairs.map((_, i) => i)));
  const [selL, setSelL] = useState<number | null>(null);
  const [selR, setSelR] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<{ l: number; r: number } | null>(null);
  const mistakes = useRef(0);
  const reported = useRef(false);

  const tryPair = (l: number | null, r: number | null) => {
    if (l === null || r === null) return;
    if (l === r) {
      const next = new Set(done);
      next.add(l);
      setDone(next);
      setSelL(null);
      setSelR(null);
      if (next.size === ex.pairs.length && !reported.current) {
        reported.current = true;
        setTimeout(() => onDone(mistakes.current), 250);
      }
    } else {
      mistakes.current += 1;
      setWrong({ l, r });
      setTimeout(() => {
        setWrong(null);
        setSelL(null);
        setSelR(null);
      }, 450);
    }
  };

  const cell = (side: "l" | "r", i: number) => {
    const isDone = done.has(i);
    const sel = side === "l" ? selL === i : selR === i;
    const isWrong = wrong && (side === "l" ? wrong.l === i : wrong.r === i);
    const state = isDone ? "correct" : isWrong ? "wrong" : sel ? "selected" : "idle";
    const text = side === "l" ? ex.pairs[i].es : ex.pairs[i].en;
    return (
      <button
        key={`${side}-${i}`}
        type="button"
        disabled={isDone || locked || !!wrong}
        onClick={() => {
          if (side === "l") {
            say(ex.pairs[i].es);
            setSelL(i);
            tryPair(i, selR);
          } else {
            setSelR(i);
            tryPair(selL, i);
          }
        }}
        className={isDone || locked ? undefined : "tap-shrink"}
        style={{
          ...optionRow(c, state),
          justifyContent: "center",
          textAlign: "center",
          minHeight: 58,
          padding: "10px 8px",
          opacity: isDone ? 0.55 : 1,
          fontFamily: side === "l" ? font.body : font.headline,
          fontSize: side === "l" ? 17 : 13.5,
          color: c.ink,
          lineHeight: 1.25,
        }}
      >
        {text}
      </button>
    );
  };

  return (
    <>
      <Kicker c={c}>Match the pairs</Kicker>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>{left.map((i) => cell("l", i))}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>{right.map((i) => cell("r", i))}</div>
      </div>
    </>
  );
}

/* Only ever called from a useState initialiser on a client-only screen
   (sessions start from a tap), so it never runs during server rendering. */
function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Minimal **bold** / *italic* support for tips and notes. */
export function rich(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} style={{ fontWeight: 700 }}>{part.slice(2, -2)}</strong>
    ) : part.startsWith("*") && part.endsWith("*") && part.length > 2 ? (
      <em key={i}>{part.slice(1, -1)}</em>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

