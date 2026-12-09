import { notFound, redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";
import { getCourse } from "@/lib/courses";
import { isLangCode } from "@/lib/languages";
import { getPathSummaries } from "@/lib/paths";
import type { UserCourseProgress } from "@/lib/supabase/types";
import { PathMap, type MapUnit } from "./path-map";

/**
 * One language's course as a path of lessons (the Learn tab). Course content
 * comes from code; progress, the review queue and the learner's paths are
 * read in one parallel wave. Availability is positional: a lesson opens when
 * the one before it is finished.
 */
export default async function LearnLanguagePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLangCode(lang)) notFound();

  const profile = await getProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  const course = getCourse(lang);

  const [paths, { data: progressRaw }, { count: dueCount }, { count: learnedCount }] = await Promise.all([
    getPathSummaries(supabase, profile),
    supabase.from("user_course_progress").select("*").eq("user_id", profile.id).eq("lang", lang),
    supabase
      .from("user_course_words")
      .select("word_key", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("lang", lang)
      .lte("next_review_at", nowIso),
    supabase
      .from("user_course_words")
      .select("word_key", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("lang", lang),
  ]);

  const progress = new Map(((progressRaw ?? []) as UserCourseProgress[]).map((p) => [p.lesson_key, p]));
  const isDone = (key: string) => progress.get(key)?.status === "completed";

  const units: MapUnit[] = course.units.map((u) => ({
    n: u.n,
    title: u.title,
    title_en: u.title_en,
    goal: u.goal ?? null,
    tips: u.lessons.filter((l) => l.tip).map((l) => ({ title: l.title_en, tip: l.tip! })),
    lessons: u.lessons.map((l) => {
      const idx = course.lessons.findIndex((x) => x.key === l.key);
      const prev = idx > 0 ? course.lessons[idx - 1] : null;
      const open = !prev || isDone(prev.key);
      return {
        key: l.key,
        title: l.title,
        title_en: l.title_en,
        position: l.position,
        hasSpeaking: l.phrases.length > 0,
        status: isDone(l.key) ? "completed" : open ? "available" : "locked",
      };
    }),
  }));

  return (
    <PathMap
      lang={lang}
      units={units}
      paths={paths.map((p) => ({ path: p.path, pct: p.pct, subtitle: p.subtitle }))}
      streak={profile.streak_days ?? 0}
      dueCount={dueCount ?? 0}
      learnedCount={learnedCount ?? 0}
    />
  );
}
