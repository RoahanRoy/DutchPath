"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { font, type Palette } from "@/lib/use-theme";
import { Icon } from "@/components/ui/icon";
import { PronunciationRecorder } from "@/components/speaking/pronunciation-recorder";
import { NORMAL_RATE, SLOW_RATE, speak, stopSpeaking, type SpeechLang } from "@/lib/speech/voice";
import { GRADED, checkBuild, checkTyped, type Exercise, type ExerciseResult } from "@/lib/courses/exercises";
import type { LanguageDef } from "@/lib/languages";
import { playCorrect, playWrong, primeSounds } from "@/lib/sfx";

/**
 * Runs one course session (a lesson or a review) in any language: a queue of
 * exercises with a feedback sheet. A graded exercise answered wrongly is
 * queued again at the end (at most twice), but only its first try counts
 * toward the results handed to `onFinish`.
 *
 * Layout follows the Parley lesson mockups: a chunky progress bar, the
 * question as a title, a word card, answers as a 2×2 grid of tiles, and a
 * Check button; feedback rises as a tinted sheet.
 *
 * Imports no Supabase client: the player that hosts it owns persistence.
 */

const MAX_RETRIES = 2;

/** "Skip for 15 min": speaking items are left out until this time. */
const SPEAK_OFF_KEY = "parley-speak-off-until";
const SPEAK_OFF_MS = 15 * 60 * 1000;

function speakOffNow(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Number(localStorage.getItem(SPEAK_OFF_KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
}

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
  newWordKeys,
  retries = MAX_RETRIES,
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
  /** word keys introduced by this lesson: their questions carry a "New word" chip */
  newWordKeys?: string[];
  /** how often a wrong answer comes back at the end (a test passes 0) */
  retries?: number;
  onFinish: (results: ExerciseResult[]) => void;
}) {
  // Sessions start from a tap, so this initialiser runs in the browser.
  const [speakOff, setSpeakOff] = useState(speakOffNow);
  const [queue, setQueue] = useState<Exercise[]>(exercises);
  const [index, setIndex] = useState(() => {
    let i = 0;
    while (speakOff && i < exercises.length - 1 && exercises[i].kind === "speak") i++;
    return i;
  });
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  // Drafts live here so the bottom bar can check them.
  const [picked, setPicked] = useState<number[]>([]);
  const [typed, setTyped] = useState("");
  const [chosen, setChosen] = useState<number | null>(null);

  const resultsRef = useRef<Record<string, ExerciseResult>>({});
  const retriesRef = useRef<Record<string, number>>({});
  const finishedRef = useRef(false);

  const ex = queue[index];
  const isNew = !!ex && "wordKey" in ex && !!ex.wordKey && !!newWordKeys?.includes(ex.wordKey);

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
    if (correct) playCorrect();
    else playWrong();
  };

  const continueOn = () => {
    if (!ex) return;
    let q = queue;
    if (feedback && !feedback.correct && (retriesRef.current[ex.id] ?? 0) < retries) {
      retriesRef.current[ex.id] = (retriesRef.current[ex.id] ?? 0) + 1;
      q = [...queue, ex];
      setQueue(q);
    }
    advance(q, index, speakOff);
  };

  const skipSpeaking = () => {
    try {
      localStorage.setItem(SPEAK_OFF_KEY, String(Date.now() + SPEAK_OFF_MS));
    } catch {
      // Still skipped for the rest of this session.
    }
    setSpeakOff(true);
    advance(queue, index, true);
  };

  const check = () => {
    if (!ex || feedback) return;
    if (ex.kind === "build") {
      const words = picked.map((i) => ex.tiles[i]);
      answer(checkBuild(words, ex.answer, ex.joiner, lang), { solution: ex.answer });
    } else if (ex.kind === "type") {
      const v = checkTyped(typed, ex.accepted, lang);
      answer(v.correct, { note: v.note, solution: v.correct ? undefined : ex.answer });
    } else if (ex.kind === "choose" && chosen !== null) {
      answer(chosen === ex.answer, { solution: ex.options[ex.answer] });
    } else if (ex.kind === "listen" && chosen !== null) {
      answer(chosen === ex.answer, { solution: `${ex.audio} = ${ex.translation}` });
    }
  };

  // Enter checks a draft, then continues after feedback.
  const keyRef = useRef<() => void>(() => {});
  useEffect(() => {
    keyRef.current = feedback ? continueOn : check;
  });
  useEffect(() => {
    if (!ex || ex.kind === "speak" || ex.kind === "type") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      keyRef.current();
    };
    // Defer so the Enter that checked an answer doesn't also continue.
    const t = setTimeout(() => window.addEventListener("keydown", onKey), 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [ex, feedback]);

  if (!ex) return null;

  const pct = (index / queue.length) * 100;
  const canCheck =
    ex.kind === "build" ? picked.length > 0
      : ex.kind === "type" ? typed.trim().length > 0
        : ex.kind === "choose" || ex.kind === "listen" ? chosen !== null
          : false;

  return (
    <>
      <TopBar c={c} tint={tint} pct={pct} count={`${Math.min(index + 1, queue.length)}/${queue.length}`} backHref={backHref} />

      <div key={`${ex.id}-${index}`} className="fm-fade-up" style={{ padding: "10px 20px 20px", flex: 1, display: "flex", flexDirection: "column" }}>
        {ex.kind === "intro" && <IntroCard c={c} lang={lang} tint={tint} showRoman={showRoman} ex={ex} voiceOk={voiceOk} say={say} />}

        {ex.kind === "choose" && (
          <>
            {isNew && <Chip tint={tint} icon="starFill">New word</Chip>}
            <Title>{ex.from === "target" ? "What does this mean?" : `How do you say this in ${lang.name}?`}</Title>
            {ex.from === "target" ? (
              <WordCard c={c} tint={tint} lang={lang} text={ex.prompt} roman={showRoman ? ex.roman : undefined} voiceOk={voiceOk} say={say} />
            ) : (
              <div style={{ ...card(c), marginTop: 16, padding: "26px 22px", textAlign: "center", fontFamily: font.body, fontWeight: 800, fontSize: 28, lineHeight: 1.25, color: c.ink }}>{ex.prompt}</div>
            )}
            <Answers
              c={c}
              tint={tint}
              options={ex.options}
              answer={ex.answer}
              chosen={chosen}
              locked={!!feedback}
              targetFont={ex.from === "en" ? lang.font : undefined}
              targetLang={ex.from === "en" ? lang.htmlLang : undefined}
              onPick={(i) => {
                setChosen(i);
                if (ex.from === "en") say(ex.options[i]);
              }}
            />
          </>
        )}

        {ex.kind === "listen" && (
          <>
            {isNew && <Chip tint={tint} icon="starFill">New word</Chip>}
            <Title>Tap what you hear</Title>
            <div style={{ ...card(c), marginTop: 16, padding: "26px 22px", display: "flex", gap: 14, alignItems: "center", justifyContent: "center" }}>
              <SpeakerButton tint={tint} size={72} onClick={() => say(ex.audio)} autoPlay={() => say(ex.audio)} />
              <SlowButton c={c} onClick={() => say(ex.audio, true)} />
            </div>
            <Answers
              c={c}
              tint={tint}
              options={ex.options}
              answer={ex.answer}
              chosen={chosen}
              locked={!!feedback}
              targetFont={lang.font}
              targetLang={lang.htmlLang}
              onPick={setChosen}
            />
          </>
        )}

        {ex.kind === "build" && (
          <BuildEx
            c={c}
            tint={tint}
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
          <TypeEx c={c} lang={lang} ex={ex} value={typed} onChange={setTyped} locked={!!feedback} onSubmit={() => (feedback ? continueOn() : check())} />
        )}

        {ex.kind === "match" && (
          <MatchEx c={c} tint={tint} lang={lang} ex={ex} locked={!!feedback} say={say} onDone={(mistakes) => answer(mistakes === 0, mistakes > 0 ? { note: `${mistakes} wrong ${mistakes === 1 ? "pair" : "pairs"} along the way.` } : {})} />
        )}

        {ex.kind === "speak" && (
          <>
            <Chip tint={tint} icon="mic">Speak</Chip>
            <Title>Say this out loud</Title>
            <div style={{ marginTop: 16, flex: 1, display: "flex", flexDirection: "column" }}>
              <PronunciationRecorder
                key={`${ex.id}-${index}`}
                c={c}
                variant="card"
                tint={tint}
                lang={lang.speech as SpeechLang}
                textFont={lang.font}
                referenceText={ex.text}
                translation={showRoman && ex.roman ? `${ex.roman} · ${ex.en}` : ex.en}
                audioUrl={null}
                audioSlowUrl={null}
                azureEnabled={azureEnabled}
                autoPlay
                continueLabel="Continue"
                onSkip={skipSpeaking}
                onDone={() => advance(queue, index, speakOff)}
              />
            </div>
          </>
        )}
      </div>

      {/* ── Bottom: check / got it, or the feedback sheet ── */}
      {ex.kind !== "speak" && (
        feedback ? (
          <FeedbackSheet c={c} lang={lang} feedback={feedback} praise={pickPraise(lang.code, index)} onContinue={continueOn} />
        ) : (
          <div style={{ position: "sticky", bottom: 0, zIndex: 30, background: c.background, padding: "12px 20px calc(var(--app-safe-bottom, 0px) + 24px)" }}>
            {ex.kind === "intro" ? (
              <button type="button" onClick={() => advance(queue, index, speakOff)} className="tap-shrink" style={bigButton(tint.fill, true)}>
                Got it
              </button>
            ) : ex.kind === "match" ? (
              <div style={{ fontSize: 14, fontWeight: 600, color: c.ink45, textAlign: "center", padding: "16px 0" }}>
                Tap a {lang.name} word, then its meaning
              </div>
            ) : (
              <button
                type="button"
                onClick={check}
                disabled={!canCheck}
                className={canCheck ? "tap-shrink" : undefined}
                style={canCheck ? bigButton(tint.fill, true) : { ...bigButton(c.fill, false), color: c.ink45, cursor: "not-allowed" }}
              >
                Check
              </button>
            )}
          </div>
        )
      )}
    </>
  );
}

function pickPraise(code: string, i: number) {
  const list = PRAISE[code] ?? ["Nice!", "Great!", "Perfect!"];
  return list[i % list.length];
}

/* ── styles ── */

function card(c: Palette): CSSProperties {
  return { background: c.card, boxShadow: c.shadowSoft, borderRadius: 26 };
}

export function bigButton(bg: string, edge: boolean): CSSProperties {
  return {
    width: "100%", height: 56, border: "none", borderRadius: 18, cursor: "pointer",
    background: bg, color: "#fff",
    fontFamily: font.body, fontWeight: 800, fontSize: 17,
    boxShadow: edge ? "inset 0 -4px 0 rgba(0,0,0,.2)" : "none",
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    transition: "background 0.2s, color 0.2s",
  };
}

/* ── pieces ── */

function TopBar({ c, tint, pct, count, backHref }: { c: Palette; tint: Tint; pct: number; count: string; backHref: string }) {
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 30, background: c.background, padding: "calc(var(--app-safe-top, 0px) + 12px) 20px 8px", display: "flex", alignItems: "center", gap: 14 }}>
      <Link href={backHref} aria-label="Quit lesson" className="tap-shrink" style={{ width: 40, height: 40, flex: "none", borderRadius: 20, background: c.fill, color: c.ink45, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon name="close" size={16} strokeWidth={3} />
      </Link>
      <div role="progressbar" aria-label="Lesson progress" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} style={{ flex: 1, height: 14, borderRadius: 7, background: c.fill, overflow: "hidden" }}>
        <div style={{ width: `${Math.max(pct, 4)}%`, height: 14, borderRadius: 7, background: tint.fill, position: "relative", transition: "width 0.4s ease" }}>
          <div style={{ position: "absolute", left: 8, right: 8, top: 3, height: 4, borderRadius: 2, background: "rgba(255,255,255,.3)" }} />
        </div>
      </div>
      <span style={{ fontFamily: font.body, fontWeight: 800, fontSize: 14, color: c.ink45, flex: "none" }}>{count}</span>
    </div>
  );
}

function Chip({ tint, icon, children }: { tint: Tint; icon: string; children: ReactNode }) {
  return (
    <span style={{ alignSelf: "flex-start", marginTop: 8, marginBottom: 8, display: "inline-flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 13, background: tint.soft, color: tint.ink, fontSize: 12, fontWeight: 800, letterSpacing: "0.5px", textTransform: "uppercase" }}>
      <Icon name={icon} size={12} />
      {children}
    </span>
  );
}

function Title({ children }: { children: ReactNode }) {
  return <h1 style={{ margin: "8px 0 0", fontFamily: font.body, fontWeight: 800, fontSize: 24, lineHeight: "30px" }}>{children}</h1>;
}

/** A speaker button; plays once on mount when `autoPlay` is given. */
function SpeakerButton({ tint, onClick, autoPlay, size = 56 }: { tint: Tint; onClick: () => void; autoPlay?: () => void; size?: number }) {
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
        background: tint.fill, color: "#fff", boxShadow: `0 4px 0 ${tint.deep}`,
      }}
    >
      <Icon name="speaker" size={Math.round(size * 0.46)} />
    </button>
  );
}

function SlowButton({ c, onClick }: { c: Palette; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Play slowly" className="tap-shrink" style={{ height: 40, padding: "0 14px", borderRadius: 20, border: "none", background: c.fill, color: c.ink, fontFamily: font.body, fontWeight: 800, fontSize: 14, cursor: "pointer" }}>
      0.7×
    </button>
  );
}

function WordCard({
  c, tint, lang, text, roman, sub, voiceOk, say,
}: {
  c: Palette; tint: Tint; lang: LanguageDef; text: string; roman?: string; sub?: string;
  voiceOk: boolean; say: (t: string, slow?: boolean) => void;
}) {
  return (
    <div style={{ ...card(c), marginTop: 16, padding: 22, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
      {voiceOk && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <SpeakerButton tint={tint} onClick={() => say(text)} autoPlay={() => say(text)} />
          <SlowButton c={c} onClick={() => say(text, true)} />
        </div>
      )}
      <div lang={lang.htmlLang} style={{ fontFamily: lang.font, fontWeight: 800, fontSize: text.length > 14 ? 32 : 46, lineHeight: 1.18, letterSpacing: lang.script === "latin" ? 0 : 1, color: c.ink }}>{text}</div>
      {roman && <div style={{ marginTop: 4, fontSize: 15, lineHeight: "20px", color: c.ink45 }}>{roman}</div>}
      {sub && <div style={{ marginTop: 6, fontSize: 17, color: c.ink70 }}>{sub}</div>}
    </div>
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
      <Chip tint={tint} icon="starFill">New word</Chip>
      <Title>Meet a new word</Title>
      <WordCard c={c} tint={tint} lang={lang} text={w.text} roman={showRoman ? w.roman : undefined} sub={w.en} voiceOk={voiceOk} say={say} />
      {w.note && (
        <div style={{ marginTop: 14, display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, lineHeight: 1.5, color: c.orInk, background: c.orSoft, borderRadius: 16, padding: "12px 14px" }}>
          <Icon name="sparkle" size={16} style={{ flex: "none", marginTop: 2 }} />
          <span>{rich(w.note)}</span>
        </div>
      )}
    </>
  );
}

/** Answer tiles: a 2×2 grid, or one column when an answer is long. */
function Answers({
  c, tint, options, answer, chosen, locked, targetFont, targetLang, onPick,
}: {
  c: Palette; tint: Tint; options: string[]; answer: number; chosen: number | null; locked: boolean;
  /** set when the options are in the target language */
  targetFont?: string; targetLang?: string;
  onPick: (i: number) => void;
}) {
  const grid = options.length === 4 && options.every((o) => o.length <= 22);
  return (
    <div role="radiogroup" aria-label="Answers" style={{ marginTop: 20, display: "grid", gridTemplateColumns: grid ? "repeat(2, minmax(0, 1fr))" : "1fr", gap: 12 }}>
      {options.map((o, i) => {
        const state = locked
          ? i === answer ? "correct" : i === chosen ? "wrong" : "off"
          : i === chosen ? "on" : "idle";
        const look = {
          idle: { border: c.line, bg: c.card, fg: c.ink },
          on: { border: tint.fill, bg: tint.soft, fg: tint.ink },
          correct: { border: c.gr, bg: c.grSoft, fg: c.grInk },
          wrong: { border: c.rd, bg: c.rdSoft, fg: c.rdInk },
          off: { border: c.line, bg: c.card, fg: c.ink },
        }[state];
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={i === chosen}
            disabled={locked}
            onClick={() => onPick(i)}
            className={locked ? undefined : "tap-shrink"}
            lang={targetLang}
            style={{
              minHeight: 72, padding: "10px 12px 14px", borderRadius: 18,
              border: `2px solid ${look.border}`, background: look.bg, color: look.fg,
              boxShadow: `inset 0 -4px 0 ${look.border}`, opacity: state === "off" ? 0.5 : 1,
              fontFamily: targetFont ?? font.body, fontWeight: 700, fontSize: targetFont ? 19 : 16, lineHeight: "21px",
              cursor: locked ? "default" : "pointer", textAlign: "center",
            }}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

function FeedbackSheet({
  c, lang, feedback, praise, onContinue,
}: { c: Palette; lang: LanguageDef; feedback: Feedback; praise: string; onContinue: () => void }) {
  const ok = feedback.correct;
  return (
    <div role="status" className="dp-sheet" style={{ position: "sticky", bottom: 0, zIndex: 30, borderRadius: "30px 30px 0 0", background: ok ? c.grSoft : c.rdSoft, padding: "22px 20px calc(var(--app-safe-bottom, 0px) + 24px)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ width: 36, height: 36, flex: "none", borderRadius: 18, background: ok ? c.gr : c.rd, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon name={ok ? "check" : "close"} size={ok ? 20 : 18} strokeWidth={3.4} />
        </span>
        <span style={{ fontFamily: font.body, fontWeight: 900, fontSize: 22, color: ok ? c.grInk : c.rdInk }}>{ok ? (feedback.note ? "Correct" : praise) : "Not quite"}</span>
      </div>
      {feedback.note && <p style={{ margin: "8px 0 0", fontSize: 15, lineHeight: "21px", color: c.ink }}>{feedback.note}</p>}
      {!ok && feedback.solution && (
        <p style={{ margin: "8px 0 0", fontSize: 15, lineHeight: "21px", color: c.ink }}>
          The answer is <span lang={lang.htmlLang} style={{ fontFamily: lang.font, fontWeight: 800 }}>{feedback.solution}</span>. You&apos;ll see it again in a minute.
        </p>
      )}
      <button type="button" onClick={onContinue} className="tap-shrink" style={{ ...bigButton(ok ? c.gr : c.rd, true), marginTop: 16 }}>
        {ok ? "Continue" : "Got it"}
      </button>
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
  c, tint, lang, ex, picked, locked, onPick, onUnpick,
}: {
  c: Palette;
  tint: Tint;
  lang: LanguageDef;
  ex: Extract<Exercise, { kind: "build" }>;
  picked: number[];
  locked: boolean;
  onPick: (tileIndex: number) => void;
  onUnpick: (position: number) => void;
}) {
  return (
    <>
      <Title>{ex.joiner === "" ? `Spell it in ${lang.name}` : `Write this in ${lang.name}`}</Title>
      <div style={{ ...card(c), marginTop: 16, padding: "18px 20px", fontFamily: font.body, fontWeight: 800, fontSize: 22, lineHeight: 1.3, color: c.ink }}>{ex.en}</div>
      <div
        style={{
          marginTop: 16, minHeight: 72, borderRadius: 18, border: `2px dashed ${picked.length ? tint.fill : c.line}`,
          padding: 10, display: "flex", flexWrap: "wrap", gap: ex.joiner === "" ? 4 : 8, alignContent: "flex-start",
        }}
        lang={lang.htmlLang}
      >
        {picked.map((ti, pos) => (
          <button key={`${ti}-${pos}`} type="button" disabled={locked} onClick={() => onUnpick(pos)} className={locked ? undefined : "tap-shrink"} style={tileStyle(c, false, lang.font)}>
            {ex.tiles[ti]}
          </button>
        ))}
      </div>
      <div lang={lang.htmlLang} style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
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
      <Title>Type it in {lang.name}</Title>
      <div style={{ ...card(c), marginTop: 16, padding: "18px 20px", fontFamily: font.body, fontWeight: 800, fontSize: 22, lineHeight: 1.3, color: c.ink }}>{ex.en}</div>
      <input
        ref={inputRef}
        value={value}
        readOnly={locked}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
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
          marginTop: 16, width: "100%", fontFamily: lang.font, fontWeight: 700, fontSize: 21, color: c.ink,
          background: c.card, border: `2px solid ${c.line}`, borderRadius: 18,
          padding: "15px 16px", outline: "none",
        }}
      />
      <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 6 }}>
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
  c, tint, lang, ex, locked, say, onDone,
}: {
  c: Palette;
  tint: Tint;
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
    const look = isDone
      ? { border: c.gr, bg: c.grSoft }
      : isWrong
        ? { border: c.rd, bg: c.rdSoft }
        : sel
          ? { border: tint.fill, bg: tint.soft }
          : { border: c.line, bg: c.card };
    const text = side === "l" ? ex.pairs[i].text : ex.pairs[i].en;
    return (
      <button
        key={`${side}-${i}`}
        type="button"
        disabled={isDone || locked || !!wrong}
        onClick={() => {
          // The result lands a moment after the last tap: unlock audio now.
          primeSounds();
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
        lang={side === "l" ? lang.htmlLang : "en"}
        style={{
          minHeight: 60, padding: "10px 8px 13px", borderRadius: 18,
          border: `2px solid ${look.border}`, background: look.bg, boxShadow: `inset 0 -4px 0 ${look.border}`,
          opacity: isDone ? 0.55 : 1,
          fontFamily: side === "l" ? lang.font : font.body,
          fontWeight: 700,
          fontSize: side === "l" ? 18 : 15,
          color: c.ink,
          lineHeight: 1.25,
          cursor: isDone || locked ? "default" : "pointer",
        }}
      >
        {text}
      </button>
    );
  };

  return (
    <>
      <Title>Match the pairs</Title>
      <div style={{ marginTop: 20, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>{left.map((i) => cell("l", i))}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>{right.map((i) => cell("r", i))}</div>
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
