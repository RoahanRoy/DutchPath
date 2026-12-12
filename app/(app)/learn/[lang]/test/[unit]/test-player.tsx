"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import { getAmsterdamDate } from "@/lib/utils";
import { LANGUAGES, pathTint, type LangCode } from "@/lib/languages";
import { wordKey, type CourseLesson, type Pool } from "@/lib/courses";
import { UNIT_TEST_PASS, UNIT_TEST_SIZE, buildUnitTest, type Exercise, type ExerciseResult } from "@/lib/courses/exercises";
import { primeSpeech, voiceStatus, warmVoices, type SpeechLang } from "@/lib/speech/voice";
import { Screen, primaryButton } from "@/components/ui/screen";
import { Icon } from "@/components/ui/icon";
import { ExerciseSession, bigButton } from "@/components/course/exercise-session";

/** XP for passing a test-out (the skipped lessons themselves give none). */
const TEST_XP = 20;

type Phase = "intro" | "session" | "saving" | "passed" | "failed";

export function UnitTestPlayer({
  lang, userId, unitN, unitTitle, lessons, skipKeys, pool, nextUnit,
}: {
  lang: LangCode;
  userId: string;
  unitN: number;
  unitTitle: string;
  lessons: CourseLesson[];
  /** the unit's lessons not yet finished: these get marked done on a pass */
  skipKeys: string[];
  pool: Pool;
  nextUnit: { n: number; title: string } | null;
}) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const def = LANGUAGES[lang];
  const t = pathTint(lang, isDark);
  const speech = def.speech as SpeechLang;
  const supabase = useMemo(() => createClient(), []);
  const updateXP = useAppStore((s) => s.updateXP);
  const addToast = useAppStore((s) => s.addToast);

  const [phase, setPhase] = useState<Phase>("intro");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [run, setRun] = useState(0);
  const [voiceOk, setVoiceOk] = useState(false);
  const [right, setRight] = useState(0);
  const startedAtRef = useRef(0);
  const backHref = `/learn/${lang}`;

  useEffect(() => {
    let cancelled = false;
    void warmVoices(speech).then(() => {
      if (!cancelled) setVoiceOk(voiceStatus(speech) === "ok");
    });
    return () => {
      cancelled = true;
    };
  }, [speech]);

  const begin = () => {
    primeSpeech();
    setExercises(buildUnitTest(lessons, pool, def, { listen: voiceStatus(speech) === "ok" }));
    setRun((r) => r + 1);
    startedAtRef.current = Date.now();
    setPhase("session");
  };

  const finish = async (results: ExerciseResult[]) => {
    const correct = results.filter((r) => r.correct).length;
    setRight(correct);
    if (correct < UNIT_TEST_PASS) {
      setPhase("failed");
      return;
    }
    setPhase("saving");
    const score = Math.round((correct / Math.max(1, results.length)) * 100);
    const now = new Date().toISOString();
    const minutes = Math.max(1, Math.ceil((Date.now() - startedAtRef.current) / 60000));
    const sb = supabase as unknown as {
      from: (t: string) => { upsert: (p: unknown, o?: Record<string, unknown>) => Promise<{ error: unknown }> };
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
    };

    // 1. The skipped lessons count as done.
    const { error: progErr } = await sb.from("user_course_progress").upsert(
      skipKeys.map((key) => ({ user_id: userId, lang, lesson_key: key, status: "completed", best_score: score, attempts: 1, last_attempt_at: now, completed_at: now })),
    );
    if (progErr) {
      console.error("test-out progress upsert failed", progErr);
      addToast({ type: "error", title: "Couldn't save your result", message: "Check your connection and try again." });
      setPhase("failed");
      return;
    }

    // 2. Their words join the review queue, first due tomorrow.
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const skipped = lessons.filter((l) => skipKeys.includes(l.key));
    const { error: wordsErr } = await sb.from("user_course_words").upsert(
      skipped.flatMap((l) => l.words).map((w) => ({ user_id: userId, lang, word_key: wordKey(w), next_review_at: tomorrow.toISOString() })),
      { onConflict: "user_id,lang,word_key", ignoreDuplicates: true },
    );
    if (wordsErr) console.error("test-out words upsert failed", wordsErr);

    // 3. XP, streak, activity, path stats: one wave (path stats take one lesson per call).
    const results2 = await Promise.all([
      sb.rpc("increment_xp", { p_user_id: userId, p_amount: TEST_XP }),
      sb.rpc("increment_streak", { p_user_id: userId }),
      sb.rpc("upsert_daily_activity", { p_user_id: userId, p_date: getAmsterdamDate(), p_xp: TEST_XP, p_minutes: minutes, p_lessons: skipKeys.length, p_words: 0 }),
      ...skipKeys.map((_, i) => sb.rpc("record_course_activity", { p_user_id: userId, p_path: lang, p_xp: i === 0 ? TEST_XP : 0, p_lessons: 1, p_words: 0 })),
    ]);
    for (const r of results2) if (r?.error) console.error("test-out RPC failed", r.error);
    updateXP(TEST_XP);
    setPhase("passed");
  };

  /* ═══ Intro ═══ */
  if (phase === "intro") {
    return (
      <Screen immersive style={{ minHeight: "100dvh" }}>
        <div style={{ padding: "calc(var(--app-safe-top, 0px) + 14px) 20px 0" }}>
          <Link href={backHref} aria-label="Close" style={{ width: 40, height: 40, borderRadius: 20, background: c.fill, color: c.ink45, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="close" size={16} strokeWidth={3} />
          </Link>
        </div>
        <div style={{ flex: 1, padding: "28px 20px 0", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <div style={{ width: 96, height: 96, borderRadius: 48, background: t.soft, color: t.fill, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="bolt" size={48} />
          </div>
          <div style={{ marginTop: 18, fontSize: 12, fontWeight: 800, letterSpacing: "0.05em", textTransform: "uppercase", color: t.ink }}>Unit {unitN} · {unitTitle}</div>
          <h1 style={{ margin: "6px 0 0", fontFamily: font.body, fontWeight: 900, fontSize: 30, lineHeight: "36px", color: c.ink }}>Too easy? Test out</h1>
          <p style={{ margin: "10px 0 0", fontSize: 16, lineHeight: "23px", color: c.ink70, maxWidth: 320 }}>
            {UNIT_TEST_SIZE} questions on this unit. Get {UNIT_TEST_PASS} right first time and you skip {skipKeys.length === 1 ? "its last lesson" : `its ${skipKeys.length} lessons`}. Their words still come back in your reviews.
          </p>
          <div style={{ marginTop: 22, width: "100%", maxWidth: 340, borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, padding: "6px 16px" }}>
            {lessons.map((l, i) => (
              <div key={l.key} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 0", borderTop: i === 0 ? "none" : `0.5px solid ${c.line}`, textAlign: "left" }}>
                <span style={{ width: 24, height: 24, borderRadius: 12, flex: "none", background: skipKeys.includes(l.key) ? c.fill : c.grSoft, color: skipKeys.includes(l.key) ? c.ink45 : c.gr, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {skipKeys.includes(l.key) ? <span style={{ fontSize: 12, fontWeight: 800 }}>{i + 1}</span> : <Icon name="check" size={14} strokeWidth={3} />}
                </span>
                <span style={{ flex: 1, fontSize: 15, fontWeight: 600, color: c.ink }}>{l.title_en}</span>
              </div>
            ))}
          </div>
          <div style={{ flex: 1, minHeight: 24 }} />
        </div>
        <div style={{ padding: "12px 20px calc(var(--app-safe-bottom, 0px) + 24px)" }}>
          <button type="button" onClick={begin} className="tap-shrink" style={bigButton(t.fill, true)}>Start test</button>
          {!voiceOk && <div style={{ marginTop: 10, fontSize: 12.5, color: c.ink45, textAlign: "center" }}>No {def.name} voice on this device, so there&apos;s no listening.</div>}
        </div>
      </Screen>
    );
  }

  /* ═══ Session ═══ */
  if (phase === "session") {
    return (
      <Screen immersive style={{ minHeight: "100dvh" }}>
        <ExerciseSession
          key={run}
          c={c}
          lang={def}
          tint={t}
          showRoman={def.romanUntilUnit >= unitN}
          exercises={exercises}
          backHref={backHref}
          azureEnabled={false}
          voiceOk={voiceOk}
          retries={0}
          onFinish={(r) => void finish(r)}
        />
      </Screen>
    );
  }

  if (phase === "saving") {
    return (
      <Screen immersive style={{ minHeight: "100dvh", justifyContent: "center" }}>
        <div role="status" style={{ padding: 40, textAlign: "center", color: c.ink45, fontSize: 15 }}>Saving…</div>
      </Screen>
    );
  }

  /* ═══ Result ═══ */
  const passed = phase === "passed";
  return (
    <Screen immersive style={{ minHeight: "100dvh" }}>
      <div className="fm-rise" style={{ flex: 1, padding: "calc(var(--app-safe-top, 0px) + 72px) 20px 0", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <div className="dp-pop" style={{ width: 104, height: 104, borderRadius: 52, background: passed ? c.grSoft : c.orSoft, color: passed ? c.gr : c.or, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon name={passed ? "trophy" : "route"} size={50} />
        </div>
        <h1 style={{ margin: "18px 0 0", fontFamily: font.body, fontWeight: 900, fontSize: 30, color: c.ink }}>
          {passed ? `Unit ${unitN} skipped!` : "Not this time"}
        </h1>
        <p style={{ margin: "8px 0 0", fontSize: 16, lineHeight: "23px", color: c.ink70, maxWidth: 320 }}>
          {passed
            ? `${right} of ${exercises.length} right. +${TEST_XP} XP, and the words join your reviews.`
            : `${right} of ${exercises.length} right; you need ${UNIT_TEST_PASS}. The lessons will get you there quickly.`}
        </p>
        <div style={{ flex: 1, minHeight: 24 }} />
      </div>
      <div style={{ padding: "12px 20px calc(var(--app-safe-bottom, 0px) + 24px)", display: "flex", flexDirection: "column", gap: 10 }}>
        {passed && nextUnit && (
          <Link href={`/learn/${lang}/test/${nextUnit.n}`} className="tap-shrink" style={{ ...primaryButton(c), background: t.fill, display: "block", textAlign: "center", textDecoration: "none" }}>
            Test out of unit {nextUnit.n} too
          </Link>
        )}
        <Link
          href={backHref}
          className="tap-shrink"
          style={passed && nextUnit
            ? { height: 44, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, color: c.co, textDecoration: "none" }
            : { ...primaryButton(c), background: t.fill, display: "block", textAlign: "center", textDecoration: "none" }}
        >
          {passed ? "Back to the path" : "Back to the lessons"}
        </Link>
        {!passed && (
          <button type="button" onClick={begin} style={{ height: 44, border: "none", background: "none", cursor: "pointer", fontFamily: font.headline, fontSize: 16, fontWeight: 700, color: c.co }}>
            Try again
          </button>
        )}
      </div>
    </Screen>
  );
}
