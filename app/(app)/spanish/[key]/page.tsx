import { redirect } from "next/navigation";

/** Old Spanish lesson URLs keep working: same lesson keys under /learn/es. */
export default async function SpanishLessonPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  redirect(`/learn/es/${encodeURIComponent(key)}`);
}
