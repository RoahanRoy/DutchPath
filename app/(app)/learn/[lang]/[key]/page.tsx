import { notFound, redirect } from "next/navigation";
import { createClient, getClaims } from "@/lib/supabase/server";
import { getCourse, lessonByKey, poolUpTo } from "@/lib/courses";
import { isLangCode } from "@/lib/languages";
import type { UserCourseProgress } from "@/lib/supabase/types";
import { CourseLessonPlayer } from "./lesson-player";

export default async function CourseLessonPage({ params }: { params: Promise<{ lang: string; key: string }> }) {
  const { lang, key } = await params;
  if (!isLangCode(lang)) notFound();
  const claims = await getClaims();
  if (!claims?.sub) redirect("/login");
  const userId = claims.sub as string;

  const course = getCourse(lang);
  const lesson = lessonByKey(course, key);
  if (!lesson) notFound();

  const supabase = await createClient();
  const { data: progressRaw } = await supabase
    .from("user_course_progress")
    .select("*")
    .eq("user_id", userId)
    .eq("lang", lang)
    .eq("lesson_key", key)
    .maybeSingle();

  const idx = course.lessons.findIndex((l) => l.key === key);
  const unit = course.units.find((u) => u.n === lesson.unit)!;

  return (
    <CourseLessonPlayer
      lang={lang}
      lesson={lesson}
      pool={poolUpTo(course, key)}
      progress={(progressRaw as UserCourseProgress | null) ?? null}
      userId={userId}
      nextKey={course.lessons[idx + 1]?.key ?? null}
      unitTitle={`Unit ${unit.n} · ${unit.title_en}`}
      unitKeys={unit.lessons.map((l) => l.key)}
      totalLessons={course.lessons.length}
      // Azure is an optional upgrade; without it speaking uses the browser's
      // free built-in recognition.
      azureEnabled={Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION)}
    />
  );
}
