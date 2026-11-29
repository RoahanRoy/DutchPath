import { createClient, getProfile } from "@/lib/supabase/server";
import { getSpeakingCurriculum } from "@/lib/supabase/reference";
import { redirect } from "next/navigation";
import { SpeakingMapClient, type SpeakingTaskSummary, type TrickySound } from "./speaking-map-client";
import { SOUND_LABELS, soundsInText } from "@/lib/speech/sounds";
import type { SpeakingWordResult, UserSpeakingProgress } from "@/lib/supabase/types";

/**
 * Speaking (Spreken) map. Deliberately NOT level-branched and never hidden by
 * exam completion — it's the part of the app that outlives the exams — so this
 * page reads neither `current_level` nor any `*_exam_completed` flag.
 */
export default async function SpeakingPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();

  const [curriculum, { data: progressRaw }, { data: attemptsRaw }] = await Promise.all([
    getSpeakingCurriculum(),
    supabase.from("user_speaking_progress").select("*").eq("user_id", profile.id),
    supabase
      .from("user_speaking_attempts")
      .select("words")
      .eq("user_id", profile.id)
      .eq("scored", true)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const progress = (progressRaw ?? []) as UserSpeakingProgress[];
  const progressMap = new Map(progress.map((p) => [p.task_id, p]));

  // Positional availability, same rule as listening/writing.
  const tasks: SpeakingTaskSummary[] = curriculum.map((task, idx) => {
    const p = progressMap.get(task.id);
    const prev = idx === 0 ? null : curriculum[idx - 1];
    const prevCompleted = prev ? progressMap.get(prev.id)?.status === "completed" : true;
    let status: UserSpeakingProgress["status"] = p?.status ?? "locked";
    if (status !== "completed" && status !== "in_progress" && prevCompleted) status = "available";
    return {
      id: task.id,
      unit: task.unit,
      position: task.position,
      kind: task.kind,
      cefr: task.cefr,
      title: task.title,
      title_en: task.title_en,
      situation_en: task.situation_en,
      xp_reward: task.xp_reward,
      estimated_minutes: task.estimated_minutes,
      item_count: task.items.filter((i) => i.role !== "partner").length,
      status,
      best_score: p?.best_score ?? null,
    };
  });

  // Tricky sounds: average word accuracy per sound across recent scored
  // attempts. A word counts toward every sound its spelling contains.
  const totals = new Map<string, { sum: number; n: number }>();
  for (const a of (attemptsRaw ?? []) as { words: SpeakingWordResult[] | null }[]) {
    for (const w of a.words ?? []) {
      if (w.errorType === "Insertion") continue;
      for (const s of soundsInText(w.word)) {
        const t = totals.get(s) ?? { sum: 0, n: 0 };
        t.sum += w.accuracy;
        t.n += 1;
        totals.set(s, t);
      }
    }
  }
  // The first sound drill that coaches each sound.
  const drillFor = new Map<string, number>();
  for (const task of curriculum) {
    if (task.kind !== "sound") continue;
    for (const item of task.items) {
      for (const s of item.focus_sounds) if (!drillFor.has(s)) drillFor.set(s, task.id);
    }
  }
  const tricky: TrickySound[] = [...totals.entries()]
    .filter(([, t]) => t.n >= 3)
    .map(([sound, t]) => ({
      sound,
      label: SOUND_LABELS[sound] ?? sound,
      avg: Math.round(t.sum / t.n),
      drillTaskId: drillFor.get(sound) ?? null,
    }))
    .filter((t) => t.avg < 85)
    .sort((a, b) => a.avg - b.avg)
    .slice(0, 3);

  return (
    <SpeakingMapClient
      tasks={tasks}
      tricky={tricky}
      scoringEnabled={Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION)}
    />
  );
}
