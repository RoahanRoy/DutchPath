import { createClient, getClaims } from "@/lib/supabase/server";
import { getSpeakingCurriculum } from "@/lib/supabase/reference";
import { redirect, notFound } from "next/navigation";
import { SpeakingPlayer } from "./speaking-player";
import type { UserSpeakingProgress } from "@/lib/supabase/types";

export default async function SpeakingTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const claims = await getClaims();
  if (!claims?.sub) redirect("/login");
  const userId = claims.sub as string;

  const taskId = parseInt(id);
  if (isNaN(taskId)) notFound();

  const supabase = await createClient();

  // Content comes from the cached curriculum (which also gives us the next
  // task without a second query); only the user's progress row is live.
  const [curriculum, { data: progressRaw }] = await Promise.all([
    getSpeakingCurriculum(),
    supabase
      .from("user_speaking_progress")
      .select("*")
      .eq("user_id", userId)
      .eq("task_id", taskId)
      .maybeSingle(),
  ]);

  const idx = curriculum.findIndex((t) => t.id === taskId);
  if (idx === -1) notFound();
  const task = curriculum[idx];
  const nextTaskId = curriculum[idx + 1]?.id ?? null;

  return (
    <SpeakingPlayer
      task={task}
      progress={(progressRaw as UserSpeakingProgress | null) ?? null}
      userId={userId}
      nextTaskId={nextTaskId}
      // Azure is an optional upgrade; without it the recorder uses the
      // browser's free built-in speech recognition.
      azureEnabled={Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION)}
    />
  );
}
