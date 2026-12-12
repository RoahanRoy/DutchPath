import { notFound, redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";
import { getCourse } from "@/lib/courses";
import { lettersIn } from "@/lib/courses/hangul";
import { getAmsterdamDate } from "@/lib/utils";
import { HangulChart } from "./hangul-chart";

/**
 * The Hangul letter chart (Korean only). A letter counts as "met" once it
 * appears in a word of a finished lesson, so the chart fills in as the
 * course goes, with no extra table.
 */
export default async function HangulPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang !== "ko") notFound();
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_course_progress")
    .select("lesson_key, completed_at")
    .eq("user_id", profile.id)
    .eq("lang", "ko")
    .eq("status", "completed");

  const rows = (data ?? []) as { lesson_key: string; completed_at: string | null }[];
  const finished = new Set(rows.map((r) => r.lesson_key));
  // Lessons finished today (Amsterdam time) introduce today's "new" letters.
  const today = getAmsterdamDate();
  const todays = new Set(
    rows.filter((r) => r.completed_at && getAmsterdamDate(new Date(r.completed_at)) === today).map((r) => r.lesson_key),
  );
  const course = getCourse("ko");
  const before = new Set<string>();
  const met = new Set<string>();
  for (const l of course.lessons) {
    if (!finished.has(l.key)) continue;
    for (const w of l.words) {
      for (const letter of lettersIn(w.text)) {
        met.add(letter);
        if (!todays.has(l.key)) before.add(letter);
      }
    }
  }
  const fresh = [...met].filter((x) => !before.has(x));

  const next = course.lessons.find((l) => !finished.has(l.key)) ?? null;
  return <HangulChart met={[...met]} fresh={fresh} nextKey={next?.key ?? null} />;
}
