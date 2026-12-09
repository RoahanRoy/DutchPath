import { SPANISH_COURSE } from "@/lib/spanish/course";
import { buildCourse } from "./build";
import type { UnitDraft } from "./types";

/**
 * Spanish, adapted from the original `lib/spanish/course.ts` (whose content
 * is unchanged). Lesson keys and word keys come out identical to the ones
 * the Spanish track already stored, so existing learners keep their history.
 */
const drafts: UnitDraft[] = SPANISH_COURSE.map((u) => ({
  title: u.title,
  title_en: u.title_en,
  icon: u.icon,
  lessons: u.lessons.map((l) => ({
    title: l.title,
    title_en: l.title_en,
    tip: l.tip,
    words: l.words.map((w) => ({ text: w.es, en: w.en, note: w.note, alts: w.alts })),
    phrases: l.phrases.map((p) => ({ text: p.es, en: p.en })),
  })),
}));

export const SPANISH = buildCourse("es", drafts);
