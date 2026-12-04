"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { Screen, GlassHeader, Kicker, Display, Card, Chip, primaryButton } from "@/components/ui/screen";
import { ExerciseSession } from "@/components/spanish/exercise-session";
import { calculateNextReview, getAmsterdamDate } from "@/lib/utils";
import { checkAndUnlockAchievements } from "@/lib/achievements";
import { primeSpeech, voiceStatus, warmVoices } from "@/lib/speech/voice";
import { wordKey, type SpanishWord } from "@/lib/spanish/course";
import { buildReviewExercises, type Exercise, type ExerciseResult, type Pool } from "@/lib/spanish/exercises";
import type { UserSpanishWord } from "@/lib/supabase/types";

export type DueWord = { word: SpanishWord; state: UserSpanishWord };

type Phase = "intro" | "session" | "saving" | "done";

/** A card is mastered once its interval reaches three weeks, as in Woordenschat. */
const MASTERED_DAYS = 21;

function nowMs() {
  return Date.now();
}

export function SpanishReviewPlayer({ due, pool, userId }: { due: DueWord[]; pool: Pool; userId: string }) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const supabase = useMemo(() => createClient(), []);
  const updateXP = useAppStore((s) => s.updateXP);
  const addToast = useAppStore((s) => s.addToast);

  const [phase, setPhase] = useState<Phase>("intro");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [voiceOk, setVoiceOk] = useState(false);
  const [summary, setSummary] = useState<{ xp: number; saved: boolean; remembered: string[]; forgot: string[] } | null>(null);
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
    primeSpeech();
    setExercises(buildReviewExercises(due.map((d) => d.word), pool, { listen: voiceStatus("es-ES") === "ok" }));
    startedAtRef.current = nowMs();
    setPhase("session");
  };

  const finish = async (results: ExerciseResult[]) => {
    setPhase("saving");
    const byKey = new Map(results.filter((r) => r.wordKey).map((r) => [r.wordKey!, r.correct]));
    const reviewed = due.filter((d) => byKey.has(wordKey(d.word)));
    const remembered = reviewed.filter((d) => byKey.get(wordKey(d.word))).map((d) => d.word.es);
    const forgot = reviewed.filter((d) => !byKey.get(wordKey(d.word))).map((d) => d.word.es);
    const xpAwarded = reviewed.length + (forgot.length === 0 && reviewed.length > 0 ? 5 : 0);
    const now = new Date().toISOString();
    const today = getAmsterdamDate();
    const elapsedSeconds = Math.floor((nowMs() - startedAtRef.current) / 1000);

    const sb = supabase as unknown as {
      from: (t: string) => { upsert: (p: unknown, o?: Record<string, unknown>) => Promise<{ error: unknown }> };
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
    };

    // 1. Reschedule each reviewed word with SM-2 (first try: right = ok, wrong = hard).
    const rows = reviewed.map(({ word, state }) => {
      const correct = byKey.get(wordKey(word)) === true;
      const next = calculateNextReview(correct ? "ok" : "hard", state);
      return {
        user_id: userId,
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
    const { error } = rows.length > 0 ? await sb.from("user_spanish_words").upsert(rows) : { error: null };
    if (error) {
      console.error("spanish review upsert failed", error);
      addToast({ type: "error", title: "Couldn't save your review", message: "Check your connection and try again." });
      setSummary({ xp: 0, saved: false, remembered, forgot });
      setPhase("done");
      return;
    }

    // 2. XP + streak + daily activity + counters (a review is not a lesson: p_completed 0).
    const rpcResults = await Promise.all([
      sb.rpc("increment_xp", { p_user_id: userId, p_amount: xpAwarded }),
      sb.rpc("increment_streak", { p_user_id: userId }),
      sb.rpc("upsert_daily_activity", {
        p_user_id: userId, p_date: today,
        p_xp: xpAwarded, p_minutes: Math.max(1, Math.ceil(elapsedSeconds / 60)),
        p_lessons: 0, p_words: reviewed.length,
      }),
      sb.rpc("increment_track_stats", { p_user_id: userId, p_track: "spanish", p_xp: xpAwarded, p_completed: 0 }),
    ]);
    for (const r of rpcResults) if (r?.error) console.error("spanish review RPC failed", r.error);
    updateXP(xpAwarded);

    // 3. Achievements + bonus XP (streak achievements can fire from a review).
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

    setSummary({ xp: xpAwarded, saved: true, remembered, forgot });
    setPhase("done");
  };

  if (due.length === 0 && phase === "intro") {
    return (
      <Screen immersive>
        <GlassHeader c={c} back="/spanish" closeIcon title="Repaso" />
        <div style={{ padding: "40px 24px", textAlign: "center", display: "flex", flexDirection: "column", gap: 14, alignItems: "center" }}>
          <span className="mso mso-fill" style={{ fontSize: 44, color: c.gr }}>task_alt</span>
          <Display c={c} style={{ fontSize: 28 }}>Nothing to review</Display>
          <div style={{ fontSize: 14, color: c.ink70, lineHeight: 1.5 }}>Your words aren&apos;t due yet. Finish a lesson to add more.</div>
          <Link href="/spanish" style={{ ...primaryButton(c, { compact: true }), display: "block", textAlign: "center", textDecoration: "none", marginTop: 8 }}>
            Back to the course
          </Link>
        </div>
      </Screen>
    );
  }

  if (phase === "intro") {
    return (
      <Screen immersive>
        <GlassHeader c={c} back="/spanish" closeIcon title="Repaso" />
        <div style={{ padding: "22px 20px calc(var(--app-safe-bottom, 0px) + 20px)", display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <Kicker c={c} color={c.co} style={{ marginBottom: 10 }}>Repaso · Review</Kicker>
            <Display c={c}>{due.length} word{due.length === 1 ? "" : "s"} due</Display>
            <div style={{ fontSize: 14, color: c.ink70, marginTop: 8, lineHeight: 1.5 }}>
              Each word comes back once. The ones you remember wait longer next time; the ones you miss return tomorrow.
            </div>
          </div>
          <Card c={c} style={{ padding: 16, display: "flex", gap: 7, flexWrap: "wrap" }}>
            {due.map((d) => (
              <Chip key={d.state.word_key} fg={c.ink} bg={c.sunk} style={{ fontFamily: font.body, fontSize: 14, fontWeight: 400 }}>{d.word.es}</Chip>
            ))}
          </Card>
          <button type="button" onClick={begin} style={primaryButton(c)}>Start review</button>
        </div>
      </Screen>
    );
  }

  if (phase === "session") {
    return (
      <Screen immersive style={{ minHeight: "100dvh" }}>
        <ExerciseSession c={c} exercises={exercises} backHref="/spanish" azureEnabled={false} voiceOk={voiceOk} onFinish={(r) => void finish(r)} />
      </Screen>
    );
  }

  if (phase === "saving" || !summary) {
    return (
      <Screen immersive>
        <GlassHeader c={c} title="Repaso" />
        <div style={{ padding: 40, textAlign: "center", color: c.ink45, fontSize: 14 }}>Saving…</div>
      </Screen>
    );
  }

  return (
    <Screen immersive>
      <GlassHeader c={c} back="/spanish" closeIcon title="Repaso" />
      <div className="fm-rise" style={{ padding: "22px 20px calc(var(--app-safe-bottom, 0px) + 20px)", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ textAlign: "center" }}>
          <Kicker c={c}>Review done</Kicker>
          <Display c={c} style={{ fontSize: 32, marginTop: 8 }}>{summary.forgot.length === 0 ? "¡Perfecto!" : "¡Buen trabajo!"}</Display>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 12 }}>
            {summary.saved ? <Chip fg={c.or} bg={c.orSoft}>+{summary.xp} XP</Chip> : <Chip fg={c.rd} bg={c.rdSoft}>Not saved</Chip>}
            <Chip fg={c.gr} bg={c.grSoft}>{summary.remembered.length} remembered</Chip>
          </div>
        </div>
        {summary.forgot.length > 0 && (
          <Card c={c} style={{ padding: 16 }}>
            <Kicker c={c} style={{ marginBottom: 10 }}>Back tomorrow</Kicker>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              {summary.forgot.map((w) => (
                <Chip key={w} fg={c.rd} bg={c.rdSoft} style={{ fontFamily: font.body, fontSize: 14, fontWeight: 400 }}>{w}</Chip>
              ))}
            </div>
          </Card>
        )}
        <Link href="/spanish" style={{ ...primaryButton(c), display: "block", textAlign: "center", textDecoration: "none" }}>
          Back to the course
        </Link>
      </div>
    </Screen>
  );
}
