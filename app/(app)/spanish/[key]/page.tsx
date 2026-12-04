import { createClient, getClaims } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { SPANISH_COURSE, SPANISH_LESSONS, lessonByKey, poolUpTo } from "@/lib/spanish/course";
import type { UserSpanishProgress } from "@/lib/supabase/types";
import { SpanishLessonPlayer } from "./lesson-player";

export default async function SpanishLessonPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const claims = await getClaims();
  if (!claims?.sub) redirect("/login");
  const userId = claims.sub as string;

  const lesson = lessonByKey(key);
  if (!lesson) notFound();

  const supabase = await createClient();
  const { data: progressRaw } = await supabase
    .from("user_spanish_progress")
    .select("*")
    .eq("user_id", userId)
    .eq("lesson_key", key)
    .maybeSingle();

  const idx = SPANISH_LESSONS.findIndex((l) => l.key === key);
  const unit = SPANISH_COURSE.find((u) => u.n === lesson.unit)!;

  return (
    <SpanishLessonPlayer
      lesson={lesson}
      pool={poolUpTo(key)}
      progress={(progressRaw as UserSpanishProgress | null) ?? null}
      userId={userId}
      nextKey={SPANISH_LESSONS[idx + 1]?.key ?? null}
      unitTitle={`${unit.title} · ${unit.title_en}`}
      unitKeys={unit.lessons.map((l) => l.key)}
      totalLessons={SPANISH_LESSONS.length}
      // Azure is an optional upgrade; without it speaking uses the browser's
      // free built-in recognition.
      azureEnabled={Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION)}
    />
  );
}
