import type { LangCode } from "@/lib/languages";
import type { Course, CourseLesson, CourseWord, Pool, UnitDraft } from "./types";

export const XP_PER_LESSON = 15;

/** The stored key for a word: its text, NFC, lower-cased. */
export function wordKey(w: Pick<CourseWord, "text">): string {
  return w.text.normalize("NFC").toLowerCase();
}

/** Turns drafts into a course with positional keys (`u1-l1`). */
export function buildCourse(lang: LangCode, drafts: UnitDraft[]): Course {
  const units = drafts.map((u, ui) => ({
    n: ui + 1,
    title: u.title,
    title_en: u.title_en,
    icon: u.icon,
    goal: u.goal,
    lessons: u.lessons.map(
      (l, li): CourseLesson => ({
        ...l,
        key: `u${ui + 1}-l${li + 1}`,
        unit: ui + 1,
        position: li + 1,
        xp_reward: XP_PER_LESSON,
      }),
    ),
  }));
  const lessons = units.flatMap((u) => u.lessons);
  const words = new Map<string, CourseWord>();
  for (const l of lessons) for (const w of l.words) if (!words.has(wordKey(w))) words.set(wordKey(w), w);
  return { lang, units, lessons, words };
}

export function lessonByKey(course: Course, key: string): CourseLesson | null {
  return course.lessons.find((l) => l.key === key) ?? null;
}

/** Words and phrases met up to and including `key`. */
export function poolUpTo(course: Course, key: string): Pool {
  const idx = course.lessons.findIndex((l) => l.key === key);
  const upto = course.lessons.slice(0, idx === -1 ? course.lessons.length : idx + 1);
  return { words: upto.flatMap((l) => l.words), phrases: upto.flatMap((l) => l.phrases) };
}

/** Lesson keys are positional: `u<unit>-l<lesson>`. Also checked in the database. */
export const LESSON_KEY = /^u[0-9]{1,3}-l[0-9]{1,3}$/;
