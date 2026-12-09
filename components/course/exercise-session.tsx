"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { font, type Palette } from "@/lib/use-theme";
import { GlassHeader, Kicker, ProgressBar, primaryButton, ghostButton, optionRow } from "@/components/ui/screen";
import { PronunciationRecorder } from "@/components/speaking/pronunciation-recorder";
import { NORMAL_RATE, SLOW_RATE, speak, stopSpeaking, type SpeechLang } from "@/lib/speech/voice";
import { GRADED, checkBuild, checkTyped, type Exercise, type ExerciseResult } from "@/lib/courses/exercises";
import type { LanguageDef } from "@/lib/languages";

/**
 * Runs one course session (a lesson or a review) in any language: a queue of
 * exercises with a feedback sheet. A graded exercise answered wrongly is
 * queued again at the end (at most twice), but only its first try counts
 * toward the results handed to `onFinish`.
 *
 * Generalised from the Spanish track's session. Imports no Supabase client:
 * the player that hosts it owns persistence.
 */

const MAX_RETRIES = 2;

/** Extra keys under the answer box, for letters a phone keyboard hides. */
const ACCENTS: Partial<Record<string, string[]>> = {
  es: ["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"],
  nl: ["é", "ë", "ï", "ü", "è"],
};

const PRAISE: Record<string, string[]> = {
  es: ["¡Muy bien!", "¡Perfecto!", "¡Excelente!", "¡Eso es!", "¡Genial!"],
  nl: ["Goed zo!", "Prima!", "Heel goed!", "Uitstekend!", "Top!"],
  ko: ["잘했어요!", "좋아요!", "완벽해요!", "최고예요!", "맞아요!"],
};

/** The language's tint, resolved for the current appearance. */
type Tint = { fill: string; deep: string; soft: string; ink: string };

type Feedback = { correct: boolean; note?: string; solution?: string };

export function ExerciseSession({
  c,
  lang,
  tint,
  showRoman,
  exercises,
  backHref,
  azureEnabled,
  voiceOk,
  onFinish,
}: {
  c: Palette;
  lang: LanguageDef;
  tint: Tint;
  /** show romanisation under target-language text (early units of non-Latin scripts) */
  showRoman: boolean;
  exercises: Exercise[];
  backHref: string;
  azureEnabled: boolean;
  /** the device has a voice for this language; otherwise audio buttons are hidden */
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
    void speak(text, { lang: lang.speech as SpeechLang, rate: slow ? SLOW_RATE : NORMAL_RATE });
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
      answer(checkBuild(words, ex.answer, ex.joiner, lang), { solution: ex.answer });
    } else if (ex.kind === "type") {
      const v = checkTyped(typed, ex.accepted, lang);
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
      ? { bg: c.grSoft, fg: c.gr, icon: "check_circle", title: feedback.note ? "Correct" : pickPraise(lang.code, index) }
      : { bg: c.rdSoft, fg: c.rd, icon: "cancel", title: "Not quite" }
    : null;

  const canSubmit = ex.kind === "build" ? picked.length > 0 : ex.kind === "type" ? typed.trim().length > 0 : false;

  return (
    <>
      <GlassHeader
        c={c}
        back={backHref}
        closeIcon
        center={<ProgressBar c={c} pct={pct} fill={tint.fill} height={12} />}
        trailing={
          <span style={{ fontSize: 11.5, fontWeight: 600, color: c.ink45, flex: "none" }}>
            {Math.min(index + 1, queue.length)}/{queue.length}
          </span>
        }
      />

      <div key={`${ex.id}-${index}`} className="fm-fade-up" style={{ padding: "22px 20px 16px", flex: 1, display: "flex", flexDirection: "column", gap: 16 }}>
        {ex.kind === "intro" && <IntroCard c={c} lang={lang} tint={tint} showRoman={showRoman} ex={ex} voiceOk={voiceOk} say={say} />}

        {ex.kind === "choose" && (
          <>
            <Kicker c={c}>{ex.from === "target" ? "What does this mean?" : `How do you say this in ${lang.name}?`}</Kicker>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {ex.from === "target" && voiceOk && <SpeakerButton tint={tint} onClick={() => say(ex.prompt)} autoPlay={() => say(ex.prompt)} />}
              <div>
                <div lang={ex.from === "target" ? lang.htmlLang : "en"} style={{ fontFamily: ex.from === "target" ? lang.font : font.body, fontWeight: 700, fontSize: 26, lineHeight: 1.25, color: c.ink }}>{ex.prompt}</div>
                {showRoman && ex.roman && <div style={{ fontSize: 14, color: c.ink45, marginTop: 2 }}>{ex.roman}</div>}
              </div>
            </div>
            <Options
              c={c}
              options={ex.options}
              answer={ex.answer}
              chosen={chosen}
              locked={!!feedback}
              targetFont={ex.from === "en" ? lang.font : undefined}
              targetLang={ex.from === "en" ? lang.htmlLang : undefined}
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
              <SpeakerButton tint={tint} size={72} onClick={() => say(ex.audio)} autoPlay={() => say(ex.audio)} />
              <button type="button" onClick={() => say(ex.audio, true)} aria-label="Play slowly" className="tap-shrink" style={{ ...roundBtn(c, 48), fontFamily: font.body, fontWeight: 800, fontSize: 14, color: c.ink }}>
                0.7×
              </button>
            </div>
            <Options
              c={c}
              options={ex.options}
              answer={ex.answer}
              chosen={chosen}
              locked={!!feedback}
              targetFont={lang.font}
              targetLang={lang.htmlLang}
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
            lang={lang}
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
          <TypeEx c={c} lang={lang} ex={ex} value={typed} onChange={setTyped} locked={!!feedback} onSubmit={submit} />
        )}

        {ex.kind === "match" && (
          <MatchEx c={c} lang={lang} ex={ex} locked={!!feedback} say={say} onDone={(mistakes) => answer(mistakes === 0, mistakes > 0 ? { note: `${mistakes} wrong ${mistakes === 1 ? "pair" : "pairs"} along the way` } : {})} />
        )}

        {ex.kind === "speak" && (
          <>
            <Kicker c={c} style={{ textAlign: "center" }}>Say it out loud</Kicker>
            <PronunciationRecorder
              key={`${ex.id}-${index}`}
              c={c}
              lang={lang.speech as SpeechLang}
              referenceText={ex.text}
              translation={showRoman && ex.roman ? `${ex.roman} · ${ex.en}` : ex.en}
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
                  <div lang={lang.htmlLang} style={{ fontFamily: lang.font, fontWeight: 700, fontSize: 18, lineHeight: 1.4, color: c.ink }}>{feedback.solution}</div>
                </div>
              )}
              <button type="button" onClick={continueOn} style={{ ...primaryButton(c), background: feedback.correct ? c.gr : c.rd }}>
                Continue
              </button>
            </>
          ) : ex.kind === "intro" ? (
            <button type="button" onClick={() => advance(queue, index, speakOff)} style={{ ...primaryButton(c), background: tint.fill }}>
              Got it
            </button>
          ) : ex.kind === "build" || ex.kind === "type" ? (
            <button type="button" onClick={submit} disabled={!canSubmit} style={{ ...primaryButton(c, { disabled: !canSubmit }), background: canSubmit ? tint.fill : c.sunk }}>
              Check
            </button>
          ) : (
            <div style={{ fontSize: 13, fontWeight: 600, color: c.ink45, textAlign: "center", padding: "6px 0" }}>
              {ex.kind === "match" ? `Tap a ${lang.name} word, then its meaning` : "Choose an answer"}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function pickPraise(code: string, i: number) {
  const list = PRAISE[code] ?? ["Nice!", "Great!", "Perfect!"];
  return list[i % list.length];
}

/* ── pieces ── */

function roundBtn(c: Palette, size: number): CSSProperties {
  return {
    width: size, height: size, flex: "none", borderRadius: 9999,
    border: "none", background: c.fill, cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center", padding: 0,
  };
}

/** A speaker button; plays once on mount when `autoPlay` is given. */
function SpeakerButton({ tint, onClick, autoPlay, size = 44 }: { tint: Tint; onClick: () => void; autoPlay?: () => void; size?: number }) {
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
      style={{
        width: size, height: size, flex: "none", borderRadius: 9999, border: "none", cursor: "pointer",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 0,
        background: tint.fill, boxShadow: `0 4px 0 ${tint.deep}`,
      }}
    >
      <span className="mso mso-fill" style={{ fontSize: size * 0.48, color: "#fff" }}>volume_up</span>
    </button>
  );
}

function IntroCard({
  c, lang, tint, showRoman, ex, voiceOk, say,
}: {
  c: Palette; lang: LanguageDef; tint: Tint; showRoman: boolean;
  ex: Extract<Exercise, { kind: "intro" }>; voiceOk: boolean; say: (t: string, slow?: boolean) => void;
}) {
  const w = ex.word;
  return (
    <>
      <span style={{ alignSelf: "flex-start", fontSize: 12, fontWeight: 800, letterSpacing: "0.05em", textTransform: "uppercase", color: tint.ink, background: tint.soft, borderRadius: 9999, padding: "5px 10px" }}>New word</span>
      <div style={{ background: c.card, boxShadow: c.shadowSoft, borderRadius: 26, padding: "28px 20px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        {voiceOk && (
          <div style={{ display: "flex", gap: 10, marginBottom: 6 }}>
            <SpeakerButton tint={tint} size={56} onClick={() => say(w.text)} autoPlay={() => say(w.text)} />
            <button type="button" onClick={() => say(w.text, true)} aria-label="Play slowly" className="tap-shrink" style={{ ...roundBtn(c, 44), alignSelf: "center", fontFamily: font.body, fontWeight: 800, fontSize: 14, color: c.ink }}>
              0.7×
            </button>
          </div>
        )}
        <div lang={lang.htmlLang} style={{ fontFamily: lang.font, fontWeight: 800, fontSize: 42, lineHeight: 1.15, color: c.ink }}>{w.text}</div>
        {showRoman && w.roman && <div style={{ fontSize: 15, color: c.ink45 }}>{w.roman}</div>}
        <div style={{ fontSize: 17, color: c.ink70 }}>{w.en}</div>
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
  c, options, answer, chosen, locked, targetFont, targetLang, onPick,
}: {
  c: Palette; options: string[]; answer: number; chosen: number | null; locked: boolean;
  /** set when the options are in the target language */
  targetFont?: string; targetLang?: string;
  onPick: (i: number) => void;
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
            <span style={{ width: 26, height: 26, flex: "none", borderRadius: 8, border: `2px solid ${c.line}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, color: c.ink45 }}>
              {i + 1}
            </span>
            <span lang={targetLang} style={{ flex: 1, fontFamily: targetFont ?? font.body, fontWeight: 700, fontSize: targetFont ? 18 : 16, lineHeight: 1.35, color: c.ink }}>{o}</span>
            {state === "correct" && <span className="mso mso-fill" style={{ fontSize: 19, color: c.gr }}>check_circle</span>}
            {state === "wrong" && <span className="mso mso-fill" style={{ fontSize: 19, color: c.rd }}>cancel</span>}
          </button>
        );
      })}
    </div>
  );
}

function tileStyle(c: Palette, used: boolean, family: string): CSSProperties {
  return {
    padding: "10px 14px 12px", borderRadius: 14, fontSize: 18, fontFamily: family, fontWeight: 700,
    border: `2px solid ${used ? "transparent" : c.line}`,
    boxShadow: used ? "none" : `inset 0 -3px 0 ${c.line}`,
    background: used ? c.sunk : c.card,
    color: used ? "transparent" : c.ink,
    cursor: used ? "default" : "pointer",
  };
}

function BuildEx({
  c, lang, ex, picked, locked, onPick, onUnpick,
}: {
  c: Palette;
  lang: LanguageDef;
  ex: Extract<Exercise, { kind: "build" }>;
  picked: number[];
  locked: boolean;
  onPick: (tileIndex: number) => void;
  onUnpick: (position: number) => void;
}) {
  return (
    <>
      <Kicker c={c}>{ex.joiner === "" ? `Spell it in ${lang.name}` : `Write this in ${lang.name}`}</Kicker>
      <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 24, lineHeight: 1.3, color: c.ink }}>{ex.en}</div>
      <div
        style={{
          minHeight: 110, borderTop: `1.5px solid ${c.line}`, borderBottom: `1.5px solid ${c.line}`,
          padding: "12px 0", display: "flex", flexWrap: "wrap", gap: ex.joiner === "" ? 4 : 8, alignContent: "flex-start",
        }}
        lang={lang.htmlLang}
      >
        {picked.map((ti, pos) => (
          <button key={`${ti}-${pos}`} type="button" disabled={locked} onClick={() => onUnpick(pos)} className={locked ? undefined : "tap-shrink"} style={tileStyle(c, false, lang.font)}>
            {ex.tiles[ti]}
          </button>
        ))}
      </div>
      <div lang={lang.htmlLang} style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", paddingTop: 4 }}>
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
              style={tileStyle(c, used, lang.font)}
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
  c, lang, ex, value, onChange, locked, onSubmit,
}: {
  c: Palette;
  lang: LanguageDef;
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
      <Kicker c={c}>Type it in {lang.name}</Kicker>
      <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 26, lineHeight: 1.25, color: c.ink }}>{ex.en}</div>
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
        lang={lang.htmlLang}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        placeholder={`In ${lang.name}…`}
        aria-label={`Your answer in ${lang.name}`}
        style={{
          width: "100%", fontFamily: lang.font, fontWeight: 700, fontSize: 21, color: c.ink,
          background: c.card, border: `2px solid ${c.line}`, borderRadius: 16,
          padding: "14px 16px", outline: "none",
        }}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {(ACCENTS[lang.code] ?? []).map((ch) => (
          <button
            key={ch}
            type="button"
            disabled={locked}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insert(ch)}
            className="tap-shrink"
            style={{
              minWidth: 40, height: 40, borderRadius: 12, border: "none",
              background: c.fill, color: c.ink, fontFamily: font.body, fontWeight: 700, fontSize: 17, cursor: "pointer",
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
  c, lang, ex, locked, say, onDone,
}: {
  c: Palette;
  lang: LanguageDef;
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
    const text = side === "l" ? ex.pairs[i].text : ex.pairs[i].en;
    return (
      <button
        key={`${side}-${i}`}
        type="button"
        disabled={isDone || locked || !!wrong}
        onClick={() => {
          if (side === "l") {
            say(ex.pairs[i].text);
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
          fontFamily: side === "l" ? lang.font : font.headline,
          fontWeight: side === "l" ? 700 : 500,
          fontSize: side === "l" ? 18 : 14,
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

