"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { Screen, primaryButton } from "@/components/ui/screen";
import { Icon, type IconName } from "@/components/ui/icon";
import { ExerciseSession } from "@/components/course/exercise-session";
import { getAmsterdamDate } from "@/lib/utils";
import { primeSpeech, voiceStatus, warmVoices, type SpeechLang } from "@/lib/speech/voice";
import { LANGUAGES, pathTint, type LangCode } from "@/lib/languages";
import type { Pool } from "@/lib/courses";
import { buildDrillExercises, GRADED, type DrillSkill, type Exercise, type ExerciseResult } from "@/lib/courses/exercises";

const COPY: Record<DrillSkill, { title: string; blurb: string; icon: IconName }> = {
  listen: { title: "Listening", blurb: "Hear words and sentences you know, and pick what was said.", icon: "headphones" },
  speak: { title: "Speaking", blurb: "Say sentences out loud and get word-by-word feedback.", icon: "mic" },
  read: { title: "Reading", blurb: "Read sentences and words you've learned and pick their meaning.", icon: "book" },
  write: { title: "Writing", blurb: "Put sentences together and spell words from memory.", icon: "pen" },
};

function nowMs() {
  return Date.now();
}

/**
 * A skill drill: a few minutes of one skill using only finished material.
 * XP is 1 per right answer (speaking items count as right once attempted).
 */
export function DrillPlayer({
  lang, skill, learned, showRoman, userId, azureEnabled,
}: {
  lang: LangCode; skill: DrillSkill; learned: Pool; showRoman: boolean; userId: string; azureEnabled: boolean;
}) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const def = LANGUAGES[lang];
  const t = pathTint(lang, isDark);
  const speech = def.speech as SpeechLang;
  const copy = COPY[skill];
  const supabase = useMemo(() => createClient(), []);
  const updateXP = useAppStore((s) => s.updateXP);
  const [phase, setPhase] = useState<"intro" | "session" | "done">("intro");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [voiceOk, setVoiceOk] = useState(false);
  const [xp, setXp] = useState(0);
  const startedAtRef = useRef(0);
  const backHref = "/practice";
  const empty = learned.words.length === 0;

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
    setExercises(buildDrillExercises(skill, learned, def, { listen: voiceStatus(speech) === "ok" }));
    startedAtRef.current = nowMs();
    setPhase("session");
  };

  const finish = async (results: ExerciseResult[]) => {
    const graded = exercises.filter((e) => GRADED.has(e.kind)).length;
    const right = results.filter((r) => r.correct).length + (exercises.length - graded);
    const earned = Math.min(20, right);
    const minutes = Math.max(1, Math.ceil((nowMs() - startedAtRef.current) / 60000));
    const sb = supabase as unknown as { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: unknown }> };
    const res = await Promise.all([
      sb.rpc("increment_xp", { p_user_id: userId, p_amount: earned }),
      sb.rpc("increment_streak", { p_user_id: userId }),
      sb.rpc("upsert_daily_activity", { p_user_id: userId, p_date: getAmsterdamDate(), p_xp: earned, p_minutes: minutes, p_lessons: 0, p_words: 0 }),
      sb.rpc("record_course_activity", { p_user_id: userId, p_path: lang, p_xp: earned, p_lessons: 0, p_words: 0 }),
    ]);
    for (const r of res) if (r?.error) console.error("drill RPC failed", r.error);
    updateXP(earned);
    setXp(earned);
    setPhase("done");
  };

  if (phase === "session") {
    return (
      <Screen immersive style={{ minHeight: "100dvh" }}>
        <ExerciseSession
          c={c} lang={def} tint={t} showRoman={showRoman} exercises={exercises} backHref={backHref}
          azureEnabled={azureEnabled} voiceOk={voiceOk} onFinish={(r) => void finish(r)}
        />
      </Screen>
    );
  }

  const blocked = empty || (skill === "listen" && !voiceOk && learned.phrases.length === 0);
  return (
    <Screen immersive style={{ minHeight: "100dvh", background: c.background }}>
      <div style={{ padding: "calc(var(--app-safe-top, 0px) + 14px) 20px 0", display: "flex" }}>
        <Link href={backHref} aria-label="Close" style={{ width: 40, height: 40, borderRadius: 20, background: c.fill, color: c.ink45, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon name="close" size={16} strokeWidth={3} />
        </Link>
      </div>
      <div className="fm-fade-up" style={{ padding: "28px 20px calc(var(--app-safe-bottom, 0px) + 24px)", display: "flex", flexDirection: "column", alignItems: "center", gap: 12, flex: 1, textAlign: "center" }}>
        <span style={{ width: 80, height: 80, borderRadius: 26, background: phase === "done" ? c.grSoft : t.soft, color: phase === "done" ? c.gr : t.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon name={phase === "done" ? "check" : copy.icon} size={38} strokeWidth={2.4} />
        </span>
        <h1 style={{ margin: 0, fontFamily: font.body, fontWeight: 900, fontSize: 28, color: c.ink }}>
          {phase === "done" ? "Drill done" : `${def.name} ${copy.title.toLowerCase()}`}
        </h1>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: c.ink45, maxWidth: 320 }}>
          {phase === "done"
            ? `+${xp} XP. Short, frequent drills like this are what make words stick.`
            : empty
              ? `Finish your first ${def.name} lesson and its words show up here for practice.`
              : copy.blurb}
        </p>
        <div style={{ flex: 1 }} />
        {phase === "done" || blocked ? (
          <Link href={empty ? `/learn/${lang}` : backHref} style={{ ...primaryButton(c), background: t.fill, display: "block", textDecoration: "none" }}>
            {empty ? "Go to the course" : "Back to Practice"}
          </Link>
        ) : (
          <button type="button" onClick={begin} className="tap-shrink" style={{ ...primaryButton(c), background: t.fill }}>
            Start · about 3 min
          </button>
        )}
      </div>
    </Screen>
  );
}
