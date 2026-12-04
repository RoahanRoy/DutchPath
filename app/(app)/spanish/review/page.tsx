import { createClient, getClaims } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SPANISH_LESSONS, SPANISH_WORDS } from "@/lib/spanish/course";
import type { UserSpanishWord } from "@/lib/supabase/types";
import { SpanishReviewPlayer, type DueWord } from "./review-player";

/** At most this many words per review session. */
const SESSION_SIZE = 15;

export default async function SpanishReviewPage() {
  const claims = await getClaims();
  if (!claims?.sub) redirect("/login");
  const userId = claims.sub as string;

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_spanish_words")
    .select("*")
    .eq("user_id", userId)
    .lte("next_review_at", new Date().toISOString())
    .order("next_review_at", { ascending: true })
    // Over-fetch a little: a key whose word was since removed from the course is skipped.
    .limit(SESSION_SIZE + 10);

  const due: DueWord[] = [];
  for (const row of (data ?? []) as UserSpanishWord[]) {
    const word = SPANISH_WORDS.get(row.word_key);
    if (!word) continue;
    due.push({ word, state: row });
    if (due.length === SESSION_SIZE) break;
  }

  return (
    <SpanishReviewPlayer
      due={due}
      // Distractors may come from anywhere in the course.
      pool={{ words: [...SPANISH_WORDS.values()], phrases: SPANISH_LESSONS.flatMap((l) => l.phrases) }}
      userId={userId}
    />
  );
}
