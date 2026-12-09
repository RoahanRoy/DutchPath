import { notFound, redirect } from "next/navigation";
import { createClient, getClaims } from "@/lib/supabase/server";
import { getCourse } from "@/lib/courses";
import { isLangCode } from "@/lib/languages";
import type { DrillSkill } from "@/lib/courses/exercises";
import { DrillPlayer } from "./drill-player";

const SKILLS: DrillSkill[] = ["listen", "speak", "read", "write"];

/** A short skill drill built from what the learner has already finished. */
export default async function DrillPage({ params }: { params: Promise<{ lang: string; skill: string }> }) {
  const { lang, skill } = await params;
  if (!isLangCode(lang) || !(SKILLS as string[]).includes(skill)) notFound();
  const claims = await getClaims();
  if (!claims?.sub) redirect("/login");
  const userId = claims.sub as string;

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_course_progress")
    .select("lesson_key")
    .eq("user_id", userId)
    .eq("lang", lang)
    .eq("status", "completed");
  const finished = new Set(((data ?? []) as { lesson_key: string }[]).map((r) => r.lesson_key));
  const lessons = getCourse(lang).lessons.filter((l) => finished.has(l.key));

  return (
    <DrillPlayer
      lang={lang}
      skill={skill as DrillSkill}
      learned={{ words: lessons.flatMap((l) => l.words), phrases: lessons.flatMap((l) => l.phrases) }}
      // Romanisation stays on while every finished lesson is in an early unit.
      showRoman={lessons.length > 0 && lessons.every((l) => l.unit <= 2)}
      userId={userId}
      azureEnabled={Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION)}
    />
  );
}
