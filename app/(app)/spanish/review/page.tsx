import { redirect } from "next/navigation";

/** Spanish review moved to /learn/es/review (same words, shared table). */
export default function SpanishReviewPage() {
  redirect("/learn/es/review");
}
