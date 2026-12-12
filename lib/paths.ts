import type { createClient } from "@/lib/supabase/server";
import { getCourse } from "@/lib/courses";
import { EXAM_PATH, LANG_CODES, isLangCode, isPathId, type PathId } from "@/lib/languages";
import type { Profile, UserPath } from "@/lib/supabase/types";

/**
 * The learner's paths with a one-line status each, for the path switcher and
 * the Today screen. One parallel read: their `user_paths` rows and their
 * finished course lessons; lesson totals come from the courses in code.
 */

export type PathSummary = {
  path: PathId;
  /** 0–100, or null where there is no single measure (the exam path) */
  pct: number | null;
  /** "Unit 2 · Café & food" */
  subtitle: string;
  /** the next lesson to take, for language paths */
  next: { key: string; title: string; title_en: string; unit: number } | null;
  lessonsDone: number;
  xp: number;
};

type Server = Awaited<ReturnType<typeof createClient>>;

/** Server-side only: reads with the request's own Supabase client. */
export async function getPathSummaries(supabase: Server, profile: Profile): Promise<PathSummary[]> {
  const [{ data: pathRows }, { data: doneRows }] = await Promise.all([
    supabase.from("user_paths").select("*").eq("user_id", profile.id).order("position").order("added_at"),
    supabase.from("user_course_progress").select("lang,lesson_key").eq("user_id", profile.id).eq("status", "completed"),
  ]);

  const done = new Map<string, Set<string>>();
  for (const r of (doneRows ?? []) as { lang: string; lesson_key: string }[]) {
    if (!done.has(r.lang)) done.set(r.lang, new Set());
    done.get(r.lang)!.add(r.lesson_key);
  }

  const rows = ((pathRows ?? []) as UserPath[]).filter((r) => isPathId(r.path));
  return rows.map((r): PathSummary => {
    const path = r.path as PathId;
    if (path === EXAM_PATH) {
      const level = profile.current_level ?? "A2";
      const date = level === "B1" ? profile.b1_exam_target_date : profile.exam_target_date;
      const days = date ? Math.ceil((new Date(date).getTime() - Date.now()) / 86_400_000) : null;
      return {
        path,
        pct: null,
        subtitle: days !== null && days > 0
          ? `${level} exam in ${days} day${days === 1 ? "" : "s"} · settle-in tools`
          : `${level} exam prep · settle-in tools`,
        next: null,
        lessonsDone: 0,
        xp: r.xp_total,
      };
    }
    const course = getCourse(path);
    const finished = done.get(path) ?? new Set<string>();
    const next = course.lessons.find((l) => !finished.has(l.key)) ?? null;
    const unit = course.units.find((u) => u.n === (next?.unit ?? course.units.length))!;
    return {
      path,
      pct: Math.round((finished.size / Math.max(1, course.lessons.length)) * 100),
      subtitle: next ? `Unit ${unit.n} · ${unit.title_en}` : "Course complete",
      next: next ? { key: next.key, title: next.title, title_en: next.title_en, unit: next.unit } : null,
      lessonsDone: finished.size,
      xp: r.xp_total,
    };
  });
}

/**
 * The path to open on: the saved one if the learner still follows it, else
 * their first path, else null (they haven't picked any yet).
 */
export function resolveActivePath(profile: Profile, paths: PathSummary[]): PathId | null {
  const saved = profile.active_path;
  if (isPathId(saved) && paths.some((p) => p.path === saved)) return saved;
  return paths[0]?.path ?? null;
}

/** Every path a learner could add, in display order. */
export const ALL_PATHS: PathId[] = [...LANG_CODES, EXAM_PATH];

export { isLangCode };
