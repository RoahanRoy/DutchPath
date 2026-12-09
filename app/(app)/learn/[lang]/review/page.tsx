import { notFound, redirect } from "next/navigation";
import { createClient, getClaims } from "@/lib/supabase/server";
import { getCourse } from "@/lib/courses";
import { isLangCode } from "@/lib/languages";
import type { UserCourseWord } from "@/lib/supabase/types";
import { CourseReviewPlayer, type DueWord } from "./review-player";

/** At most this many words per review session. */
const SESSION_SIZE = 15;

export default async function CourseReviewPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLangCode(lang)) notFound();
  const claims = await getClaims();
  if (!claims?.sub) redirect("/login");
  const userId = claims.sub as string;

  const course = getCourse(lang);
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_course_words")
    .select("*")
    .eq("user_id", userId)
    .eq("lang", lang)
    .lte("next_review_at", new Date().toISOString())
    .order("next_review_at", { ascending: true })
    // Over-fetch a little: a key whose word was since removed from the course is skipped.
    .limit(SESSION_SIZE + 10);

  const due: DueWord[] = [];
  for (const row of (data ?? []) as UserCourseWord[]) {
    const word = course.words.get(row.word_key);
    if (!word) continue;
    due.push({ word, state: row });
    if (due.length === SESSION_SIZE) break;
  }

  return (
    <CourseReviewPlayer
      lang={lang}
      due={due}
      // Distractors may come from anywhere in the course.
      pool={{ words: [...course.words.values()], phrases: course.lessons.flatMap((l) => l.phrases) }}
      userId={userId}
    />
  );
}
