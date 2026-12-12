import { notFound, redirect } from "next/navigation";
import { createClient, getClaims } from "@/lib/supabase/server";
import { getCourse, poolUpTo } from "@/lib/courses";
import { isLangCode } from "@/lib/languages";
import { UnitTestPlayer } from "./test-player";

/**
 * "Too easy? Test out": a ten-question test on one unit. Offered unit by
 * unit: only for the unit you're in now (every earlier unit finished), so
 * a learner skips ahead gradually, one passed test at a time.
 */
export default async function UnitTestPage({ params }: { params: Promise<{ lang: string; unit: string }> }) {
  const { lang, unit: unitParam } = await params;
  if (!isLangCode(lang)) notFound();
  const claims = await getClaims();
  if (!claims?.sub) redirect("/login");
  const userId = claims.sub as string;

  const course = getCourse(lang);
  const unit = course.units.find((u) => u.n === Number(unitParam));
  if (!unit) notFound();

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_course_progress")
    .select("lesson_key")
    .eq("user_id", userId)
    .eq("lang", lang)
    .eq("status", "completed");
  const done = new Set(((data ?? []) as { lesson_key: string }[]).map((r) => r.lesson_key));

  const earlierDone = course.units.filter((u) => u.n < unit.n).every((u) => u.lessons.every((l) => done.has(l.key)));
  const remaining = unit.lessons.filter((l) => !done.has(l.key));
  if (!earlierDone || remaining.length === 0) redirect(`/learn/${lang}`);

  const last = unit.lessons[unit.lessons.length - 1];
  const nextUnit = course.units.find((u) => u.n === unit.n + 1) ?? null;

  return (
    <UnitTestPlayer
      lang={lang}
      userId={userId}
      unitN={unit.n}
      unitTitle={unit.title_en}
      lessons={unit.lessons}
      skipKeys={remaining.map((l) => l.key)}
      pool={poolUpTo(course, last.key)}
      nextUnit={nextUnit ? { n: nextUnit.n, title: nextUnit.title_en } : null}
    />
  );
}
