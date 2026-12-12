"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { Screen, primaryButton } from "@/components/ui/screen";
import { Icon } from "@/components/ui/icon";
import { ExerciseSession, rich } from "@/components/course/exercise-session";
import { getAmsterdamDate } from "@/lib/utils";
import { checkAndUnlockAchievements } from "@/lib/achievements";
import { primeSpeech, voiceStatus, warmVoices, type SpeechLang } from "@/lib/speech/voice";
import { LANGUAGES, pathTint, type LangCode } from "@/lib/languages";
import { wordKey, type CourseLesson, type Pool } from "@/lib/courses";
import { buildLessonExercises, type Exercise, type ExerciseResult } from "@/lib/courses/exercises";
import type { UserCourseProgress } from "@/lib/supabase/types";

interface Props {
  lang: LangCode;
  lesson: CourseLesson;
  pool: Pool;
  progress: UserCourseProgress | null;
  userId: string;
  nextKey: string | null;
  unitTitle: string;
  /** every lesson key in this lesson's unit, for the unit achievement */
  unitKeys: string[];
  totalLessons: number;
  azureEnabled: boolean;
}

type Phase = "intro" | "session" | "mistakes" | "saving" | "done";
type Summary = { score: number; xp: number; saved: boolean; correct: number; total: number; minutes: number; seconds: number; missed: Exercise[] };

/** Wall-clock read, kept out of render (only event handlers call it). */
function nowMs() {
  return Date.now();
}

/**
 * One lesson of any language course: intro → session → save → celebration.
 * Saving mirrors the other tracks' order: progress row → review queue →
 * one parallel RPC wave → achievements → bonus XP.
 */
export function CourseLessonPlayer({ lang, lesson, pool, progress, userId, nextKey, unitTitle, unitKeys, totalLessons, azureEnabled }: Props) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const def = LANGUAGES[lang];
  const t = pathTint(lang, isDark);
  const speech = def.speech as SpeechLang;
  const showRoman = def.romanUntilUnit >= lesson.unit;
  const supabase = useMemo(() => createClient(), []);
  const updateXP = useAppStore((s) => s.updateXP);
  const addToast = useAppStore((s) => s.addToast);
  const streak = useAppStore((s) => s.profile?.streak_days ?? 0);

  const [phase, setPhase] = useState<Phase>("intro");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [run, setRun] = useState(0);
  const [voiceOk, setVoiceOk] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const startedAtRef = useRef(0);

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
    // iOS only lets speech start from a tap; this one unlocks it for the session.
    primeSpeech();
    const canRecord = typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function";
    setExercises(buildLessonExercises(lesson, pool, def, { listen: voiceStatus(speech) === "ok", speak: canRecord }));
    setRun((r) => r + 1);
    startedAtRef.current = nowMs();
    setSummary(null);
    setPhase("session");
  };

  const finish = async (results: ExerciseResult[]) => {
    setPhase("saving");
    const wrongIds = new Set(results.filter((r) => !r.correct).map((r) => r.id));
    const missed = exercises.filter((e) => wrongIds.has(e.id));
    const correct = results.filter((r) => r.correct).length;
    const total = results.length;
    const score = total > 0 ? Math.round((correct / total) * 100) : 100;
    const xpAwarded = Math.round((lesson.xp_reward * Math.max(score, 50)) / 100) + (score === 100 ? 5 : 0);
    const now = new Date().toISOString();
    const today = getAmsterdamDate();
    const elapsedSeconds = Math.floor((nowMs() - startedAtRef.current) / 1000);
    const minutes = Math.max(1, Math.ceil(elapsedSeconds / 60));

    const sb = supabase as unknown as {
      from: (t: string) => {
        upsert: (p: unknown, o?: Record<string, unknown>) => Promise<{ error: unknown }>;
      };
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
    };

    // 1. Progress row
    const { error: progErr } = await sb.from("user_course_progress").upsert({
      user_id: userId,
      lang,
      lesson_key: lesson.key,
      status: "completed",
      best_score: Math.max(score, progress?.best_score ?? 0),
      attempts: (progress?.attempts ?? 0) + 1,
      last_attempt_at: now,
      completed_at: progress?.completed_at ?? now,
    });
    if (progErr) {
      console.error("course progress upsert failed", progErr);
      addToast({ type: "error", title: "Couldn't save your progress", message: "Check your connection and try again." });
      setSummary({ score, xp: 0, saved: false, correct, total, minutes, seconds: elapsedSeconds, missed });
      setPhase("done");
      return;
    }

    // 2. No unlock write: availability is positional. The lesson's words join
    //    the review queue, first due tomorrow; known words keep their schedule.
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const { error: wordsErr } = await sb.from("user_course_words").upsert(
      lesson.words.map((w) => ({ user_id: userId, lang, word_key: wordKey(w), next_review_at: tomorrow.toISOString() })),
      { onConflict: "user_id,lang,word_key", ignoreDuplicates: true },
    );
    if (wordsErr) console.error("course words upsert failed", wordsErr);

    // 3. XP + streak + daily activity + per-path stats, one parallel wave.
    const rpcResults = await Promise.all([
      sb.rpc("increment_xp", { p_user_id: userId, p_amount: xpAwarded }),
      sb.rpc("increment_streak", { p_user_id: userId }),
      sb.rpc("upsert_daily_activity", {
        p_user_id: userId, p_date: today,
        p_xp: xpAwarded, p_minutes: minutes,
        p_lessons: 1, p_words: 0,
      }),
      sb.rpc("record_course_activity", { p_user_id: userId, p_path: lang, p_xp: xpAwarded, p_lessons: 1, p_words: 0 }),
    ]);
    for (const r of rpcResults) if (r?.error) console.error("lesson completion RPC failed", r.error);

    updateXP(xpAwarded);

    // 4. Achievements + bonus XP (Spanish has its own; other courses don't yet).
    if (lang === "es") {
      const unlocked = await checkAndUnlockAchievements(supabase as never, userId, {
        track: "spanish",
        score,
        timeSpentSeconds: elapsedSeconds,
        spanishUnitKeys: unitKeys,
        spanishTotal: totalLessons,
      });
      let bonusXP = 0;
      for (const a of unlocked) {
        bonusXP += a.xp_reward;
        addToast({ type: "achievement", title: `${a.icon} ${a.title}`, xp: a.xp_reward });
      }
      if (bonusXP > 0) {
        await sb.rpc("increment_xp", { p_user_id: userId, p_amount: bonusXP });
        updateXP(bonusXP);
      }
    }

    setSummary({ score, xp: xpAwarded, saved: true, correct, total, minutes, seconds: elapsedSeconds, missed });
    setPhase("done");
  };

  const backHref = `/learn/${lang}`;

  /* ═══ Intro ═══ */
  if (phase === "intro") {
    return (
      <Screen immersive style={{ minHeight: "100dvh", background: c.background }}>
        <div style={{ padding: "calc(var(--app-safe-top, 0px) + 14px) 20px 0", display: "flex", alignItems: "center", gap: 12 }}>
          <Link href={backHref} aria-label="Close" style={{ width: 40, height: 40, borderRadius: 20, background: c.fill, color: c.ink45, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="close" size={16} strokeWidth={3} />
          </Link>
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: 13, fontWeight: 700, color: t.ink, background: t.soft, padding: "6px 12px", borderRadius: 9999 }}>+{lesson.xp_reward} XP</span>
        </div>

        <div style={{ padding: "18px 20px 0", display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", color: t.ink }}>{unitTitle}</div>
            <h1 lang={def.htmlLang} style={{ margin: "6px 0 0", fontFamily: def.font, fontWeight: 800, fontSize: 32, lineHeight: 1.15, color: c.ink }}>{lesson.title}</h1>
            <div style={{ fontSize: 16, color: c.ink45, marginTop: 4 }}>{lesson.title_en}</div>
          </div>

          <div style={{ padding: "6px 16px", borderRadius: 22, background: c.card, boxShadow: c.shadowSoft }}>
            {lesson.words.map((w, i) => (
              <div key={w.text} style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, padding: "11px 0", borderTop: i === 0 ? "none" : `0.5px solid ${c.line}` }}>
                <span>
                  <span lang={def.htmlLang} style={{ fontFamily: def.font, fontWeight: 700, fontSize: 18, color: c.ink }}>{w.text}</span>
                  {showRoman && w.roman && <span style={{ fontSize: 13, color: c.ink45, marginLeft: 8 }}>{w.roman}</span>}
                </span>
                <span style={{ fontSize: 14, color: c.ink45, textAlign: "right" }}>{w.en}</span>
              </div>
            ))}
          </div>

          {lesson.tip && (
            <div style={{ padding: 16, borderRadius: 22, background: t.soft }}>
              <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.05em", textTransform: "uppercase", color: t.ink, marginBottom: 6 }}>Good to know</div>
              <div style={{ fontSize: 15, lineHeight: 1.6, color: c.ink }}>{rich(lesson.tip)}</div>
            </div>
          )}

          {!voiceOk && (
            <div style={{ fontSize: 13, lineHeight: 1.5, color: c.ink45, textAlign: "center" }}>
              No {def.name} voice on this device yet, so listening exercises are skipped. iPhones and most Android phones have one; you
              can add it under Settings › Accessibility › Spoken content (iPhone) or Text-to-speech (Android).
            </div>
          )}

          {/* Room for the pinned button below. */}
          <div style={{ height: "calc(var(--app-safe-bottom, 0px) + 96px)", flex: "none" }} />
        </div>
        {/* Pinned to the bottom so it stays in the thumb zone on long intros. */}
        <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 30, background: c.background, borderTop: `0.5px solid ${c.line}` }}>
          <div style={{ maxWidth: 460, margin: "0 auto", padding: "12px 20px calc(var(--app-safe-bottom, 0px) + 12px)" }}>
            <button type="button" onClick={begin} className="tap-shrink" style={{ ...primaryButton(c), background: t.fill }}>
              {progress?.status === "completed" ? "Practise again" : "Start lesson"}
            </button>
          </div>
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
          showRoman={showRoman}
          exercises={exercises}
          backHref={backHref}
          azureEnabled={azureEnabled}
          voiceOk={voiceOk}
          newWordKeys={lesson.words.map(wordKey)}
          onFinish={(r) => void finish(r)}
        />
      </Screen>
    );
  }

  /* ═══ Review mistakes: a short replay, nothing saved ═══ */
  if (phase === "mistakes" && summary) {
    return (
      <Screen immersive style={{ minHeight: "100dvh" }}>
        <ExerciseSession
          key={`m${run}`}
          c={c}
          lang={def}
          tint={t}
          showRoman={showRoman}
          exercises={summary.missed}
          backHref={backHref}
          azureEnabled={azureEnabled}
          voiceOk={voiceOk}
          onFinish={() => setPhase("done")}
        />
      </Screen>
    );
  }

  /* ═══ Saving ═══ */
  if (phase === "saving" || !summary) {
    return (
      <Screen immersive style={{ minHeight: "100dvh", justifyContent: "center" }}>
        <div role="status" style={{ padding: 40, textAlign: "center", color: c.ink45, fontSize: 15 }}>Saving…</div>
      </Screen>
    );
  }

  /* ═══ Done ═══ */
  const clock = `${Math.floor(summary.seconds / 60)}:${String(summary.seconds % 60).padStart(2, "0")}`;
  const nMissed = summary.missed.length;
  return (
    <div data-immersive style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", background: c.background, fontFamily: font.headline, position: "relative", overflow: "hidden" }}>
      <Confetti tint={t.fill} />
      <div className="fm-rise" style={{ width: "100%", maxWidth: 420, margin: "0 auto", padding: "calc(var(--app-safe-top, 0px) + 72px) 20px 0", display: "flex", flexDirection: "column", alignItems: "center", flex: 1 }}>
        <div className="dp-pop" style={{ width: 112, height: 112, borderRadius: 56, background: isDark ? "rgba(245,163,0,.2)" : "#FFF1CC", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 88, height: 88, borderRadius: 44, background: "#F5A300", boxShadow: "0 6px 0 #C27F00", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="trophy" size={44} color="#fff" />
          </div>
        </div>
        <h1 style={{ margin: "18px 0 0", fontFamily: font.body, fontWeight: 900, fontSize: 30, color: c.ink, textAlign: "center" }}>
          {summary.score >= 90 ? "Lesson complete!" : summary.score >= 60 ? "Nicely done!" : "Lesson done!"}
        </h1>
        <p style={{ margin: "4px 0 0", fontSize: 15, color: c.ink45, textAlign: "center" }}>
          {lesson.title_en} · {def.name} unit {lesson.unit}
        </p>

        <div style={{ marginTop: 22, width: "100%", display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
          {[
            { label: "XP earned", value: summary.saved ? `${summary.xp}` : "—", bolt: summary.saved, ink: isDark ? "#FFC94D" : "#8F5A00", line: isDark ? "#7A5600" : "#FFD66B" },
            { label: "Accuracy", value: `${summary.score}%`, bolt: false, ink: c.gr, line: isDark ? "#1E6B36" : "#A6E3B8" },
            { label: "Time", value: clock, bolt: false, ink: c.co, line: isDark ? "#2B4A99" : "#B9CCFF" },
          ].map((s) => (
            <div key={s.label} style={{ padding: "12px 8px", borderRadius: 20, background: c.card, border: `2px solid ${s.line}`, textAlign: "center" }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.05em", textTransform: "uppercase", color: s.ink }}>{s.label}</div>
              <div style={{ marginTop: 4, fontFamily: font.body, fontWeight: 900, fontSize: 24, color: c.ink, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                {s.bolt && <Icon name="bolt" size={18} color={c.gold} />}
                {s.value}
              </div>
            </div>
          ))}
        </div>

        {summary.saved ? (
          <div style={{ marginTop: 14, width: "100%", padding: "14px 16px", borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ width: 48, height: 48, borderRadius: 16, background: isDark ? "rgba(255,122,0,.2)" : "#FFEBD6", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name="flame" size={28} color={c.flame} />
            </span>
            <span style={{ flex: 1 }}>
              <span style={{ display: "block", fontFamily: font.body, fontWeight: 800, fontSize: 17, color: c.ink }}>
                {Math.max(1, streak)}-day streak
              </span>
              <span style={{ display: "block", fontSize: 13, color: c.ink45 }}>
                {summary.correct} of {summary.total} right first time. New words come back tomorrow.
              </span>
            </span>
          </div>
        ) : (
          <div role="alert" style={{ marginTop: 14, fontSize: 14, color: c.rd, textAlign: "center" }}>Not saved. Check your connection and try again.</div>
        )}

        <div style={{ marginTop: 18, width: "100%" }}>
          <div style={{ fontFamily: font.body, fontWeight: 800, fontSize: 15, color: c.ink45, margin: "0 4px 8px" }}>
            {lesson.words.length} new words
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {lesson.words.map((w) => (
              <span key={w.text} style={{ minHeight: 36, padding: "0 12px", borderRadius: 18, background: t.soft, color: t.ink, display: "flex", alignItems: "center", gap: 6 }}>
                <span lang={def.htmlLang} style={{ fontFamily: def.font, fontWeight: 700, fontSize: 16 }}>{w.text}</span>
                <span style={{ fontSize: 13, color: c.ink45 }}>{w.en}</span>
              </span>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 24 }} />
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10, paddingBottom: "calc(var(--app-safe-bottom, 0px) + 24px)" }}>
          <Link
            href={nextKey ? `/learn/${lang}/${nextKey}` : backHref}
            className="tap-shrink"
            style={{ ...primaryButton(c), background: t.fill, display: "block", textAlign: "center", textDecoration: "none" }}
          >
            Continue
          </Link>
          <button
            type="button"
            onClick={() => {
              if (nMissed > 0) {
                primeSpeech();
                setRun((r) => r + 1);
                setPhase("mistakes");
              } else {
                setPhase("intro");
              }
            }}
            style={{ height: 44, border: "none", background: "none", cursor: "pointer", fontFamily: font.headline, fontSize: 16, fontWeight: 700, color: c.co }}
          >
            {nMissed > 0 ? `Review my ${nMissed} mistake${nMissed === 1 ? "" : "s"}` : "Practise again"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** A few static confetti pieces: decoration only. */
function Confetti({ tint }: { tint: string }) {
  const bits = [
    [10, 9, 10, 16, -24, tint], [24, 18, 8, 8, 0, "#F5A300"], [16, 25, 12, 7, 32, "#D42A63"], [29, 10, 7, 14, 18, "#34C759"],
    [6, 18, 9, 9, 40, "#1F5EFF"], [74, 10, 10, 16, 28, "#F5A300"], [86, 17, 12, 7, -30, tint], [77, 24, 8, 8, 0, "#C8460C"],
    [90, 26, 7, 14, -12, "#1F5EFF"], [67, 16, 9, 9, 15, "#D42A63"],
  ] as const;
  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {bits.map(([x, y, w, h, r, col], i) => (
        <span
          key={i}
          className="fm-fade-in"
          style={{
            position: "absolute", left: `${x}%`, top: `${y}%`, width: w, height: h, borderRadius: 3, background: col,
            transform: `rotate(${r}deg)`, animationDelay: `${i * 40}ms`,
          }}
        />
      ))}
    </div>
  );
}
