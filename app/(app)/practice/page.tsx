import { redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";
import { getCourse } from "@/lib/courses";
import { EXAM_PATH } from "@/lib/languages";
import { getPathSummaries, resolveActivePath } from "@/lib/paths";
import type { UserCourseWord } from "@/lib/supabase/types";
import { PracticeClient, type TrickyWord } from "./practice-client";

/**
 * The Practice tab: spaced review and four skill drills for the active
 * language, or the exam path's practice tracks.
 */
export default async function PracticePage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const supabase = await createClient();
  const paths = await getPathSummaries(supabase, profile);
  const active = resolveActivePath(profile, paths);
  if (!active) redirect("/paths");

  const chips = paths.map((p) => ({ path: p.path, pct: p.pct, subtitle: p.subtitle }));
  const streak = profile.streak_days ?? 0;

  if (active === EXAM_PATH) {
    const { count: vocabDue } = await supabase
      .from("user_vocabulary")
      .select("card_id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .lte("next_review_at", new Date().toISOString());
    return <PracticeClient path={active} paths={chips} streak={streak} due={vocabDue ?? 0} learned={0} strength={null} tricky={[]} />;
  }

  const nowIso = new Date().toISOString();
  const [{ data: wordsRaw }] = await Promise.all([
    supabase.from("user_course_words").select("word_key,status,next_review_at,incorrect_count,correct_count").eq("user_id", profile.id).eq("lang", active),
  ]);
  const rows = (wordsRaw ?? []) as Pick<UserCourseWord, "word_key" | "status" | "next_review_at" | "incorrect_count" | "correct_count">[];
  const course = getCourse(active);
  const due = rows.filter((r) => r.next_review_at <= nowIso).length;
  const strength = {
    learning: rows.filter((r) => r.status === "learning").length,
    reviewing: rows.filter((r) => r.status === "reviewing").length,
    mastered: rows.filter((r) => r.status === "mastered").length,
  };
  const tricky: TrickyWord[] = rows
    .filter((r) => r.incorrect_count > 0 && course.words.has(r.word_key))
    .sort((a, b) => b.incorrect_count - a.incorrect_count || a.correct_count - b.correct_count)
    .slice(0, 3)
    .map((r) => {
      const w = course.words.get(r.word_key)!;
      const level = r.status === "mastered" ? 3 : r.status === "reviewing" ? 2 : 1;
      return { text: w.text, en: w.en, level };
    });

  return <PracticeClient path={active} paths={chips} streak={streak} due={due} learned={rows.length} strength={strength} tricky={tricky} />;
}
