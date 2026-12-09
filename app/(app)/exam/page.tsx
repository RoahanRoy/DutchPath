import { redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";
import { getSpeakingCurriculum } from "@/lib/supabase/reference";
import { getPathSummaries } from "@/lib/paths";
import { ExamClient, type ExamTrack } from "./exam-client";

/**
 * The Inburgering exam path: the Dutch exam tracks (A2 / B1) and the Settle
 * tools, under one roof. Counts what each track has and what the learner has
 * finished, in one parallel wave (this was the old Learn hub's job).
 */
export default async function ExamPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const level = profile.current_level ?? "A2";
  const isB1 = level === "B1";
  const nowIso = new Date().toISOString();

  const [
    paths,
    { count: lessonTotal },
    { count: lessonDone },
    { count: writingTotal },
    { count: writingDone },
    { count: listeningTotal },
    { count: listeningDone },
    { count: vocabTotal },
    { count: vocabDue },
    { count: vocabMastered },
    speakingCurriculum,
    { count: speakingDone },
    { count: checklistDone },
    { count: checklistTotal },
  ] = await Promise.all([
    getPathSummaries(supabase, profile),
    supabase.from("lessons").select("id", { count: "exact", head: true }).eq("level", level),
    supabase
      .from("user_lesson_progress")
      .select("lesson_id, lessons!inner(level)", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("status", "completed")
      .eq("lessons.level", level),
    supabase.from("writing_tasks").select("id", { count: "exact", head: true }).eq("level", level),
    supabase
      .from("user_writing_progress")
      .select("task_id, writing_tasks!inner(level)", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("status", "completed")
      .eq("writing_tasks.level", level),
    supabase.from("listening_tasks").select("id", { count: "exact", head: true }).eq("level", level),
    supabase
      .from("user_listening_progress")
      .select("task_id, listening_tasks!inner(level)", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("status", "completed")
      .eq("listening_tasks.level", level),
    supabase.from("vocabulary_cards").select("id", { count: "exact", head: true }).eq("level", level),
    supabase
      .from("user_vocabulary")
      .select("card_id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .lte("next_review_at", nowIso),
    supabase
      .from("user_vocabulary")
      .select("card_id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("status", "mastered"),
    getSpeakingCurriculum(),
    supabase
      .from("user_speaking_progress")
      .select("task_id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("status", "completed"),
    supabase
      .from("settle_timeline_items")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("status", "done"),
    supabase.from("settle_timeline_items").select("id", { count: "exact", head: true }).eq("user_id", profile.id),
  ]);

  // Completing a track's exam hides it, as before; KNM stays A2-only.
  const lessonsHidden = isB1 ? profile.b1_exam_completed : profile.exam_completed;
  const writingHidden = isB1 ? profile.b1_writing_exam_completed : profile.writing_exam_completed;
  const listeningHidden = isB1 ? profile.b1_listening_exam_completed : profile.listening_exam_completed;

  const n = (v: number | null | undefined) => v ?? 0;
  const pct = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0);

  const tracks: ExamTrack[] = [
    { key: "lessons", href: "/lessons", nl: "Lezen", en: "Reading", pct: pct(n(lessonDone), n(lessonTotal)), meta: `${n(lessonDone)} of ${n(lessonTotal)}`, hidden: Boolean(lessonsHidden), measured: true },
    { key: "listening", href: "/listening", nl: "Luisteren", en: "Listening", pct: pct(n(listeningDone), n(listeningTotal)), meta: `${n(listeningDone)} of ${n(listeningTotal)}`, hidden: Boolean(listeningHidden), measured: true },
    { key: "writing", href: "/writing", nl: "Schrijven", en: "Writing", pct: pct(n(writingDone), n(writingTotal)), meta: `${n(writingDone)} of ${n(writingTotal)}`, hidden: Boolean(writingHidden), measured: true },
    { key: "speaking", href: "/speaking", nl: "Spreken", en: "Speaking", pct: pct(n(speakingDone), speakingCurriculum.length), meta: `${n(speakingDone)} of ${speakingCurriculum.length}`, hidden: false, measured: true },
    {
      key: "vocabulary", href: "/vocabulary", nl: "Woorden", en: "Vocabulary", pct: pct(n(vocabMastered), n(vocabTotal)),
      meta: n(vocabDue) > 0 ? `${n(vocabDue)} due` : `${n(vocabMastered)} mastered`, hidden: false, measured: true,
    },
    // KNM has no tables (client-local progress), so it can't report a percentage.
    { key: "knm", href: "/knm", nl: "KNM", en: "Dutch society", pct: 0, meta: "10 themes", hidden: isB1 || Boolean(profile.knm_exam_completed), measured: false },
  ];

  const visible = tracks.filter((t) => !t.hidden);
  const measured = visible.filter((t) => t.measured);
  const ready = measured.length ? Math.round(measured.reduce((s, t) => s + t.pct, 0) / measured.length) : 0;
  const weakest = measured.length ? [...measured].sort((a, b) => a.pct - b.pct)[0] : null;

  const examDate = (isB1 ? profile.b1_exam_target_date : profile.exam_target_date) ?? null;
  const daysLeft = examDate ? Math.ceil((Date.parse(`${examDate}T00:00:00Z`) - Date.parse(nowIso)) / 86_400_000) : null;

  return (
    <ExamClient
      level={level}
      tracks={visible}
      ready={ready}
      weakest={weakest ? weakest.nl : null}
      examDate={examDate}
      daysLeft={daysLeft}
      checklist={{ done: n(checklistDone), total: n(checklistTotal) }}
      paths={paths.map((p) => ({ path: p.path, pct: p.pct, subtitle: p.subtitle }))}
      streak={profile.streak_days ?? 0}
    />
  );
}
