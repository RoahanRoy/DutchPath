import { redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";
import { getActiveRules } from "@/lib/settle/rules";
import { getSpeakingCurriculum } from "@/lib/supabase/reference";
import { getAmsterdamDate } from "@/lib/utils";
import { getCourse } from "@/lib/courses";
import { EXAM_PATH, isLangCode, pathName } from "@/lib/languages";
import { getPathSummaries, resolveActivePath } from "@/lib/paths";
import type { DailyActivity, Lesson, SettleTimelineItem } from "@/lib/supabase/types";
import { TodayClient, type PlanRow, type UpNext } from "./today-client";

/**
 * Today: the daily goal, the next lesson on the active path and a short plan
 * (review, a skill drill, other paths with words due). The previous home
 * feed (dashboard-client.tsx) is kept but no longer rendered.
 *
 * One parallel wave for everything both kinds of path need; the exam path
 * adds a second, smaller wave for its own next items.
 */
export default async function TodayPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const supabase = await createClient();

  const today = getAmsterdamDate();
  const nowIso = new Date().toISOString();
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 8);

  const [paths, { data: activityRaw }, { data: dueRaw }] = await Promise.all([
    getPathSummaries(supabase, profile),
    supabase.from("daily_activity").select("*").eq("user_id", profile.id).gte("date", weekAgo.toISOString().slice(0, 10)),
    supabase.from("user_course_words").select("lang").eq("user_id", profile.id).lte("next_review_at", nowIso).limit(1000),
  ]);

  const active = resolveActivePath(profile, paths);
  if (!active) redirect("/paths");

  const activity = (activityRaw ?? []) as DailyActivity[];
  const minutesToday = activity.find((a) => a.date === today)?.minutes_spent ?? 0;

  const dueBy = new Map<string, number>();
  for (const r of (dueRaw ?? []) as { lang: string }[]) dueBy.set(r.lang, (dueBy.get(r.lang) ?? 0) + 1);

  let upNext: UpNext | null = null;
  const plan: PlanRow[] = [];

  if (isLangCode(active)) {
    const summary = paths.find((p) => p.path === active)!;
    const course = getCourse(active);
    const lesson = summary.next ? course.lessons.find((l) => l.key === summary.next!.key)! : null;
    if (lesson) {
      upNext = {
        href: `/learn/${active}/${lesson.key}`,
        kicker: `Up next · Unit ${lesson.unit}, lesson ${lesson.position}`,
        title: lesson.title_en,
        native: lesson.title,
        sample: lesson.phrases[0] ?? (lesson.words[0] ? { text: lesson.words[0].text, en: lesson.words[0].en } : null),
        meta: "~6 min · listen, speak, read, write",
        cta: summary.lessonsDone === 0 ? "Start" : "Start",
      };
    }
    const due = dueBy.get(active) ?? 0;
    plan.push({
      href: `/learn/${active}/review`,
      icon: "sparkle",
      title: "Review words",
      sub: due > 0 ? `${due} due · about ${Math.max(1, Math.ceil(due / 5))} min` : summary.lessonsDone > 0 ? "All caught up" : "Starts after your first lesson",
      done: due === 0 && summary.lessonsDone > 0,
    });
    if (summary.lessonsDone > 0) {
      plan.push({ href: `/learn/${active}/drill/speak`, icon: "mic", title: "Speaking drill", sub: "Say what you've learned · 3 min", done: false });
      plan.push({ href: `/learn/${active}/drill/listen`, icon: "headphones", title: "Listening drill", sub: "Hear and pick · 3 min", done: false });
    }
  } else {
    const level = profile.current_level ?? "A2";
    const [{ data: nextLessonRow }, { count: vocabDue }, speakingCurriculum, { data: speakingDoneRaw }, settleRules, { data: settleRaw }] =
      await Promise.all([
        supabase
          .from("user_lesson_progress")
          .select("lesson_id, lessons!inner(id, title, type, week, day, xp_reward, estimated_minutes, level)")
          .eq("user_id", profile.id)
          .eq("status", "available")
          .eq("lessons.level", level)
          .order("lesson_id", { ascending: true })
          .limit(1)
          .maybeSingle(),
        supabase.from("user_vocabulary").select("card_id", { count: "exact", head: true }).eq("user_id", profile.id).lte("next_review_at", nowIso),
        getSpeakingCurriculum(),
        supabase.from("user_speaking_progress").select("task_id").eq("user_id", profile.id).eq("status", "completed"),
        getActiveRules(),
        supabase
          .from("settle_timeline_items")
          .select("*")
          .eq("user_id", profile.id)
          .in("status", ["due", "upcoming"])
          .not("due_date", "is", null)
          .order("due_date", { ascending: true })
          .limit(1),
      ]);
    const lesson = (nextLessonRow as unknown as { lessons: Lesson | null } | null)?.lessons ?? null;
    upNext = lesson
      ? {
          href: `/lessons/${lesson.id}`,
          kicker: `Up next · ${level} week ${lesson.week}, day ${lesson.day}`,
          title: lesson.title,
          native: null,
          sample: null,
          meta: `~${lesson.estimated_minutes ?? 10} min · +${lesson.xp_reward} XP`,
          cta: "Start",
        }
      : { href: "/exam", kicker: `${level} exam prep`, title: "Pick a track", native: null, sample: null, meta: "Reading, listening, writing, speaking, KNM", cta: "Open" };

    plan.push({
      href: "/vocabulary",
      icon: "sparkle",
      title: "Dutch vocabulary",
      sub: (vocabDue ?? 0) > 0 ? `${vocabDue} words due` : "All caught up",
      done: (vocabDue ?? 0) === 0,
    });
    const doneIds = new Set(((speakingDoneRaw ?? []) as { task_id: number }[]).map((r) => r.task_id));
    const speak = speakingCurriculum.find((t) => !doneIds.has(t.id));
    if (speak) plan.push({ href: `/speaking/${speak.id}`, icon: "mic", title: "Spreken", sub: `${speak.title} · ${speak.estimated_minutes} min`, done: false });
    const item = ((settleRaw ?? []) as SettleTimelineItem[])[0];
    const rule = item ? settleRules.find((r) => r.key === item.rule_key) : null;
    if (item?.due_date && rule) {
      const days = Math.round((Date.parse(`${item.due_date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
      plan.push({ href: "/settle", icon: "list", title: rule.title_en, sub: days < 0 ? "Overdue" : days === 0 ? "Due today" : `Due in ${days} day${days === 1 ? "" : "s"}`, done: false });
    }
  }

  // Other paths with words waiting.
  for (const p of paths) {
    if (p.path === active || p.path === EXAM_PATH) continue;
    const due = dueBy.get(p.path) ?? 0;
    if (due > 0) plan.push({ href: `/learn/${p.path}/review`, icon: "sparkle", title: `${pathName(p.path)} review`, sub: `${due} words due`, done: false, path: p.path });
  }

  // Monday-first week strip from daily activity (Amsterdam dates).
  const dt = new Date(`${today}T12:00:00Z`);
  const monday = new Date(dt);
  monday.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7));
  const active7 = new Set(activity.filter((a) => (a.xp_earned ?? 0) > 0).map((a) => a.date));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    return { label: "MTWTFSS"[i], done: active7.has(iso), today: iso === today, future: iso > today };
  });

  return (
    <TodayClient
      active={active}
      paths={paths.map((p) => ({ path: p.path, pct: p.pct, subtitle: p.subtitle }))}
      streak={profile.streak_days ?? 0}
      initial={(profile.username ?? "?").slice(0, 1).toUpperCase()}
      dateLabel={dt.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
      goal={Math.max(5, profile.daily_goal_minutes ?? 15)}
      minutes={minutesToday}
      week={week}
      upNext={upNext}
      plan={plan}
    />
  );
}
