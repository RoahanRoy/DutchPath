import { createClient, getProfile } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SPANISH_COURSE, SPANISH_LESSONS } from "@/lib/spanish/course";
import type { UserSpanishProgress } from "@/lib/supabase/types";
import { SpanishMapClient, type SpanishLessonSummary, type SpanishUnitSummary } from "./spanish-map-client";

/**
 * Spanish (Español) course map. Like Speaking it is NOT level-branched and
 * never hidden, so this page reads neither `current_level` nor any
 * `*_exam_completed` flag. The course comes from code; only progress and the
 * review queue are read from the database.
 */
export default async function SpanishPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const [{ data: progressRaw }, { count: dueCount }, { count: learnedCount }, { data: nextDueRaw }] = await Promise.all([
    supabase.from("user_spanish_progress").select("*").eq("user_id", profile.id),
    supabase
      .from("user_spanish_words")
      .select("word_key", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .lte("next_review_at", nowIso),
    supabase.from("user_spanish_words").select("word_key", { count: "exact", head: true }).eq("user_id", profile.id),
    supabase
      .from("user_spanish_words")
      .select("next_review_at")
      .eq("user_id", profile.id)
      .gt("next_review_at", nowIso)
      .order("next_review_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  const progress = new Map(((progressRaw ?? []) as UserSpanishProgress[]).map((p) => [p.lesson_key, p]));

  // Positional availability, same rule as speaking / listening / writing.
  const units: SpanishUnitSummary[] = SPANISH_COURSE.map((u) => ({
    n: u.n,
    title: u.title,
    title_en: u.title_en,
    icon: u.icon,
    lessons: u.lessons.map((l): SpanishLessonSummary => {
      const idx = SPANISH_LESSONS.findIndex((x) => x.key === l.key);
      const prev = idx > 0 ? SPANISH_LESSONS[idx - 1] : null;
      const p = progress.get(l.key);
      const done = p?.status === "completed";
      const open = !prev || progress.get(prev.key)?.status === "completed";
      return {
        key: l.key,
        title: l.title,
        title_en: l.title_en,
        wordCount: l.words.length,
        words: l.words.slice(0, 4).map((w) => w.es),
        xp_reward: l.xp_reward,
        status: done ? "completed" : open ? "available" : "locked",
        best_score: p?.best_score ?? null,
      };
    }),
  }));

  const nextDue = (nextDueRaw as { next_review_at: string } | null)?.next_review_at ?? null;
  let nextDueLabel: string | null = null;
  if (nextDue) {
    const h = Math.round((Date.parse(nextDue) - Date.parse(nowIso)) / 3_600_000);
    const d = Math.round(h / 24);
    nextDueLabel = h < 1 ? "within the hour" : h < 24 ? `in ${h} hour${h === 1 ? "" : "s"}` : `in ${d} day${d === 1 ? "" : "s"}`;
  }

  return (
    <SpanishMapClient
      units={units}
      dueCount={dueCount ?? 0}
      learnedCount={learnedCount ?? 0}
      nextDueLabel={nextDueLabel}
    />
  );
}
