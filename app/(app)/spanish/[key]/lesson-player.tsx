"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { Screen, GlassHeader, Kicker, Display, Card, Chip, primaryButton, secondaryButton } from "@/components/ui/screen";
import { ExerciseSession, rich } from "@/components/spanish/exercise-session";
import { getAmsterdamDate, getStarRating } from "@/lib/utils";
import { checkAndUnlockAchievements } from "@/lib/achievements";
import { primeSpeech, voiceStatus, warmVoices } from "@/lib/speech/voice";
import { wordKey, type SpanishLesson } from "@/lib/spanish/course";
import { buildLessonExercises, type Exercise, type ExerciseResult, type Pool } from "@/lib/spanish/exercises";
import type { UserSpanishProgress } from "@/lib/supabase/types";

interface Props {
  lesson: SpanishLesson;
  pool: Pool;
  progress: UserSpanishProgress | null;
  userId: string;
  nextKey: string | null;
  unitTitle: string;
  /** every lesson key in this lesson's unit, for the unit achievement */
  unitKeys: string[];
  totalLessons: number;
  azureEnabled: boolean;
}

type Phase = "intro" | "session" | "saving" | "done";

/** Wall-clock read, kept out of render (only event handlers call it). */
function nowMs() {
  return Date.now();
}

export function SpanishLessonPlayer({ lesson, pool, progress, userId, nextKey, unitTitle, unitKeys, totalLessons, azureEnabled }: Props) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const supabase = useMemo(() => createClient(), []);
  const updateXP = useAppStore((s) => s.updateXP);
  const addToast = useAppStore((s) => s.addToast);

  const [phase, setPhase] = useState<Phase>("intro");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [run, setRun] = useState(0);
  const [voiceOk, setVoiceOk] = useState(false);
  const [summary, setSummary] = useState<{ score: number; xp: number; saved: boolean; correct: number; total: number } | null>(null);
  const startedAtRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    void warmVoices("es-ES").then(() => {
      if (!cancelled) setVoiceOk(voiceStatus("es-ES") === "ok");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const begin = () => {
    // iOS only lets speech start from a tap; this one unlocks it for the session.
    primeSpeech();
    const canRecord = typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function";
    setExercises(buildLessonExercises(lesson, pool, { listen: voiceStatus("es-ES") === "ok", speak: canRecord }));
    setRun((r) => r + 1);
    startedAtRef.current = nowMs();
    setSummary(null);
    setPhase("session");
  };

  /* ── completion: mirror the other tracks' order ── */
  const finish = async (results: ExerciseResult[]) => {
    setPhase("saving");
    const correct = results.filter((r) => r.correct).length;
    const total = results.length;
    const score = total > 0 ? Math.round((correct / total) * 100) : 100;
    const xpAwarded = Math.round((lesson.xp_reward * Math.max(score, 50)) / 100) + (score === 100 ? 5 : 0);
    const now = new Date().toISOString();
    const today = getAmsterdamDate();
    const elapsedSeconds = Math.floor((nowMs() - startedAtRef.current) / 1000);

    const sb = supabase as unknown as {
      from: (t: string) => {
        upsert: (p: unknown, o?: Record<string, unknown>) => Promise<{ error: unknown }>;
      };
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
    };

    // 1. Progress row
    const { error: progErr } = await sb.from("user_spanish_progress").upsert({
      user_id: userId,
      lesson_key: lesson.key,
      status: "completed",
      best_score: Math.max(score, progress?.best_score ?? 0),
      attempts: (progress?.attempts ?? 0) + 1,
      last_attempt_at: now,
      completed_at: progress?.completed_at ?? now,
    });
    if (progErr) {
      console.error("spanish progress upsert failed", progErr);
      addToast({ type: "error", title: "Couldn't save your progress", message: "Check your connection and try again." });
      setSummary({ score, xp: 0, saved: false, correct, total });
      setPhase("done");
      return;
    }

    // 2. No unlock write: availability is positional (see spanish/page.tsx).
    //    The lesson's words join the review queue, first due tomorrow. Words
    //    already there keep their schedule (a replay doesn't reset them).
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const { error: wordsErr } = await sb.from("user_spanish_words").upsert(
      lesson.words.map((w) => ({ user_id: userId, word_key: wordKey(w), next_review_at: tomorrow.toISOString() })),
      { onConflict: "user_id,word_key", ignoreDuplicates: true },
    );
    if (wordsErr) console.error("spanish words upsert failed", wordsErr);

    // 3. XP + streak + daily activity + spanish counters, one parallel wave.
    const rpcResults = await Promise.all([
      sb.rpc("increment_xp", { p_user_id: userId, p_amount: xpAwarded }),
      sb.rpc("increment_streak", { p_user_id: userId }),
      sb.rpc("upsert_daily_activity", {
        p_user_id: userId, p_date: today,
        p_xp: xpAwarded, p_minutes: Math.max(1, Math.ceil(elapsedSeconds / 60)),
        p_lessons: 1, p_words: 0,
      }),
      sb.rpc("increment_track_stats", { p_user_id: userId, p_track: "spanish", p_xp: xpAwarded, p_completed: 1 }),
    ]);
    for (const r of rpcResults) if (r?.error) console.error("spanish completion RPC failed", r.error);

    updateXP(xpAwarded);

    // 4. Achievements + bonus XP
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

    setSummary({ score, xp: xpAwarded, saved: true, correct, total });
    setPhase("done");
  };

  /* ═══ Intro ═══ */
  if (phase === "intro") {
    return (
      <Screen immersive>
        <GlassHeader c={c} back="/spanish" closeIcon title={lesson.title} trailing={<Chip fg={c.or} bg={c.orSoft} style={{ fontWeight: 700 }}>+{lesson.xp_reward} XP</Chip>} />
        <div style={{ padding: "22px 20px calc(var(--app-safe-bottom, 0px) + 20px)", display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <Kicker c={c} color={c.or} style={{ marginBottom: 10 }}>{unitTitle}</Kicker>
            <Display c={c}>{lesson.title}</Display>
            <div style={{ fontSize: 14, color: c.ink45, marginTop: 6 }}>{lesson.title_en}</div>
          </div>

          <Card c={c} style={{ padding: 16 }}>
            <Kicker c={c} style={{ marginBottom: 10 }}>New words</Kicker>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {lesson.words.map((w) => (
                <div key={w.es} style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ fontFamily: font.body, fontSize: 18, color: c.ink }}>{w.es}</span>
                  <span style={{ fontSize: 12.5, color: c.ink45, textAlign: "right" }}>{w.en}</span>
                </div>
              ))}
            </div>
          </Card>

          {lesson.tip && (
            <Card c={c} tone="sunken" style={{ borderLeft: `3px solid ${c.or}`, padding: 16 }}>
              <Kicker c={c} color={c.orInk} style={{ marginBottom: 8 }}>Good to know</Kicker>
              <div style={{ fontSize: 14.5, lineHeight: 1.6, color: c.ink }}>{rich(lesson.tip)}</div>
            </Card>
          )}

          {!voiceOk && (
            <div style={{ fontSize: 12, lineHeight: 1.5, color: c.ink45, textAlign: "center" }}>
              No Spanish voice found on this device yet, so listening exercises are skipped. Most phones and Chrome have
              one; on Windows you can add Spanish under Settings › Time &amp; language › Speech.
            </div>
          )}

          <button type="button" onClick={begin} style={primaryButton(c)}>
            {progress?.status === "completed" ? "Practise again" : "Start lesson"}
          </button>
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
          exercises={exercises}
          backHref="/spanish"
          azureEnabled={azureEnabled}
          voiceOk={voiceOk}
          onFinish={(r) => void finish(r)}
        />
      </Screen>
    );
  }

  /* ═══ Saving ═══ */
  if (phase === "saving" || !summary) {
    return (
      <Screen immersive>
        <GlassHeader c={c} title={lesson.title} />
        <div style={{ padding: 40, textAlign: "center", color: c.ink45, fontSize: 14 }}>Saving…</div>
      </Screen>
    );
  }

  /* ═══ Done ═══ */
  const stars = getStarRating(summary.score);
  return (
    <div data-immersive style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", justifyContent: "center", background: c.background, fontFamily: font.headline, padding: "24px 24px calc(var(--app-safe-bottom, 0px) + 24px)" }}>
      <div className="fm-rise" style={{ width: "100%", maxWidth: 420, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <Kicker c={c} style={{ letterSpacing: "0.2em" }}>Lección completada</Kicker>
          <Display c={c} style={{ fontSize: 34, margin: "9px 0 0" }}>
            {summary.score >= 90 ? "¡Excelente!" : summary.score >= 70 ? "¡Muy bien!" : "¡Bien hecho!"}
          </Display>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 20 }}>
          {[1, 2, 3].map((s) => (
            <span key={s} className={s <= stars ? "mso mso-fill" : "mso"} style={{ fontSize: 34, color: s <= stars ? c.or : c.ink25 }}>star</span>
          ))}
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
          {[
            { value: `${summary.score}%`, label: "first try", fg: c.co },
            { value: summary.saved ? `+${summary.xp}` : "—", label: "xp", fg: c.or },
            { value: `${lesson.words.length}`, label: "new words", fg: c.gr },
          ].map((s) => (
            <Card key={s.label} c={c} style={{ flex: 1, padding: 13, textAlign: "center", borderRadius: 15 }}>
              <div style={{ fontFamily: font.body, fontSize: 24, lineHeight: 1, color: s.fg }}>{s.value}</div>
              <Kicker c={c} style={{ letterSpacing: "0.13em", marginTop: 4 }}>{s.label}</Kicker>
            </Card>
          ))}
        </div>

        {!summary.saved && (
          <div style={{ fontSize: 13, color: c.rd, textAlign: "center", marginBottom: 14 }}>Not saved. Check your connection and try again.</div>
        )}
        {summary.saved && (
          <div style={{ fontSize: 13, lineHeight: 1.5, color: c.ink70, textAlign: "center", marginBottom: 18 }}>
            {summary.correct} of {summary.total} right first time. Today&apos;s words come back for review tomorrow.
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Link href={nextKey ? `/spanish/${nextKey}` : "/spanish"} style={{ ...primaryButton(c), display: "block", textAlign: "center", textDecoration: "none" }}>
            {nextKey ? "Next lesson" : "Back to the course"}
          </Link>
          <button type="button" onClick={() => setPhase("intro")} style={secondaryButton(c)}>
            Practise again
          </button>
        </div>
      </div>
    </div>
  );
}
