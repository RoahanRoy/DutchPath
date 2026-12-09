"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { Screen, primaryButton } from "@/components/ui/screen";
import { Icon } from "@/components/ui/icon";
import { ExerciseSession } from "@/components/course/exercise-session";
import { calculateNextReview, getAmsterdamDate } from "@/lib/utils";
import { checkAndUnlockAchievements } from "@/lib/achievements";
import { primeSpeech, voiceStatus, warmVoices, type SpeechLang } from "@/lib/speech/voice";
import { LANGUAGES, pathTint, type LangCode } from "@/lib/languages";
import { wordKey, type CourseWord, type Pool } from "@/lib/courses";
import { buildReviewExercises, type Exercise, type ExerciseResult } from "@/lib/courses/exercises";
import type { UserCourseWord } from "@/lib/supabase/types";

export type DueWord = { word: CourseWord; state: UserCourseWord };

type Phase = "intro" | "session" | "saving" | "done";

/** A word is mastered once its interval reaches three weeks. */
const MASTERED_DAYS = 21;

function nowMs() {
  return Date.now();
}

/**
 * Spaced review of a language's due words: one exercise each, then SM-2
 * rescheduling (right first time = ok, wrong = hard). Review XP is 1 per word,
 * plus 5 when none was missed.
 */
export function CourseReviewPlayer({ lang, due, pool, userId }: { lang: LangCode; due: DueWord[]; pool: Pool; userId: string }) {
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
  const [voiceOk, setVoiceOk] = useState(false);
  const [summary, setSummary] = useState<{ xp: number; saved: boolean; remembered: CourseWord[]; forgot: CourseWord[] } | null>(null);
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
    setExercises(buildReviewExercises(due.map((d) => d.word), pool, def, { listen: voiceStatus(speech) === "ok" }));
    startedAtRef.current = nowMs();
    setPhase("session");
  };

  const finish = async (results: ExerciseResult[]) => {
    setPhase("saving");
    const byKey = new Map(results.filter((r) => r.wordKey).map((r) => [r.wordKey!, r.correct]));
    const reviewed = due.filter((d) => byKey.has(wordKey(d.word)));
    const remembered = reviewed.filter((d) => byKey.get(wordKey(d.word))).map((d) => d.word);
    const forgot = reviewed.filter((d) => !byKey.get(wordKey(d.word))).map((d) => d.word);
    const xpAwarded = reviewed.length + (forgot.length === 0 && reviewed.length > 0 ? 5 : 0);
    const now = new Date().toISOString();
    const today = getAmsterdamDate();
    const elapsedSeconds = Math.floor((nowMs() - startedAtRef.current) / 1000);

    const sb = supabase as unknown as {
      from: (t: string) => { upsert: (p: unknown, o?: Record<string, unknown>) => Promise<{ error: unknown }> };
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
    };

    // 1. Reschedule each reviewed word with SM-2.
    const rows = reviewed.map(({ word, state }) => {
      const correct = byKey.get(wordKey(word)) === true;
      const next = calculateNextReview(correct ? "ok" : "hard", state);
      return {
        user_id: userId,
        lang,
        word_key: wordKey(word),
        status: next.interval_days >= MASTERED_DAYS ? "mastered" : next.repetitions >= 2 ? "reviewing" : "learning",
        ease_factor: next.ease_factor,
        interval_days: next.interval_days,
        repetitions: next.repetitions,
        next_review_at: next.next_review_at.toISOString(),
        correct_count: state.correct_count + (correct ? 1 : 0),
        incorrect_count: state.incorrect_count + (correct ? 0 : 1),
        created_at: state.created_at,
        updated_at: now,
      };
    });
    const { error } = rows.length > 0 ? await sb.from("user_course_words").upsert(rows) : { error: null };
    if (error) {
      console.error("course review upsert failed", error);
      addToast({ type: "error", title: "Couldn't save your review", message: "Check your connection and try again." });
      setSummary({ xp: 0, saved: false, remembered, forgot });
      setPhase("done");
      return;
    }

    // 2. XP + streak + daily activity + per-path stats (a review is not a lesson).
    const rpcResults = await Promise.all([
      sb.rpc("increment_xp", { p_user_id: userId, p_amount: xpAwarded }),
      sb.rpc("increment_streak", { p_user_id: userId }),
      sb.rpc("upsert_daily_activity", {
        p_user_id: userId, p_date: today,
        p_xp: xpAwarded, p_minutes: Math.max(1, Math.ceil(elapsedSeconds / 60)),
        p_lessons: 0, p_words: reviewed.length,
      }),
      sb.rpc("record_course_activity", { p_user_id: userId, p_path: lang, p_xp: xpAwarded, p_lessons: 0, p_words: reviewed.length }),
    ]);
    for (const r of rpcResults) if (r?.error) console.error("review RPC failed", r.error);
    updateXP(xpAwarded);

    // 3. Achievements (streak ones can fire from a review) + bonus XP.
    if (lang === "es") {
      const unlocked = await checkAndUnlockAchievements(supabase as never, userId, {
        track: "spanish",
        score: reviewed.length > 0 ? Math.round((remembered.length / reviewed.length) * 100) : 0,
        timeSpentSeconds: elapsedSeconds,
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

    setSummary({ xp: xpAwarded, saved: true, remembered, forgot });
    setPhase("done");
  };

  const closeButton = (
    <Link href={backHref} aria-label="Close" style={{ width: 40, height: 40, borderRadius: 20, background: c.fill, color: c.ink45, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Icon name="close" size={16} strokeWidth={3} />
    </Link>
  );

  if (phase === "session") {
    return (
      <Screen immersive style={{ minHeight: "100dvh" }}>
        <ExerciseSession
          c={c}
          lang={def}
          tint={t}
          showRoman={false}
          exercises={exercises}
          backHref={backHref}
          azureEnabled={false}
          voiceOk={voiceOk}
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

  const empty = due.length === 0;
  const done = phase === "done" && summary;

  return (
    <Screen immersive style={{ minHeight: "100dvh", background: c.background }}>
      <div style={{ padding: "calc(var(--app-safe-top, 0px) + 14px) 20px 0", display: "flex" }}>{closeButton}</div>
      <div className="fm-fade-up" style={{ padding: "24px 20px calc(var(--app-safe-bottom, 0px) + 24px)", display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <span style={{ width: 72, height: 72, borderRadius: 24, background: done || empty ? c.grSoft : t.soft, color: done || empty ? c.gr : t.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={done || empty ? "check" : "sparkle"} size={34} strokeWidth={2.6} />
          </span>
          <h1 style={{ margin: 0, fontFamily: font.body, fontWeight: 900, fontSize: 28, color: c.ink }}>
            {done ? (summary.saved ? "Review done" : "Not saved") : empty ? "All caught up" : `${due.length} word${due.length === 1 ? "" : "s"} to review`}
          </h1>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: c.ink45, maxWidth: 320 }}>
            {done
              ? summary.saved
                ? `+${summary.xp} XP. ${summary.remembered.length} remembered, ${summary.forgot.length} to practise again soon.`
                : "Check your connection and try again."
              : empty
                ? `Nothing due in ${def.name} right now. Finish a lesson and its words come back here tomorrow.`
                : "A few minutes of spaced review keeps words from fading. Words you miss come back sooner."}
          </p>
        </div>

        {done && summary.forgot.length > 0 && (
          <div style={{ padding: "6px 16px", borderRadius: 22, background: c.card, boxShadow: c.shadowSoft }}>
            {summary.forgot.map((w, i) => (
              <div key={w.text} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "11px 0", borderTop: i === 0 ? "none" : `0.5px solid ${c.line}` }}>
                <span lang={def.htmlLang} style={{ fontFamily: def.font, fontWeight: 700, fontSize: 17, color: c.ink }}>{w.text}</span>
                <span style={{ fontSize: 14, color: c.ink45 }}>{w.en}</span>
              </div>
            ))}
          </div>
        )}

        <div style={{ flex: 1 }} />
        {done || empty ? (
          <Link href={backHref} style={{ ...primaryButton(c), background: t.fill, display: "block", textAlign: "center", textDecoration: "none" }}>
            Back to the path
          </Link>
        ) : (
          <button type="button" onClick={begin} className="tap-shrink" style={{ ...primaryButton(c), background: t.fill }}>
            Start review
          </button>
        )}
      </div>
    </Screen>
  );
}
