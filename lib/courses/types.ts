import type { LangCode } from "@/lib/languages";

/**
 * The shape every language course shares. Content lives in code (one file
 * per language under `lib/courses/`), versioned with the UI that renders it.
 * Only learners' progress is stored, keyed by the stable strings built here:
 *
 *   lesson key  "u1-l1"            positional: unit 1, lesson 1
 *   word key    wordKey(word)      the word's text, NFC, lower-cased
 *
 * Changing a word's `text` changes its key and orphans its review history,
 * and reordering lessons reassigns keys. So append new lessons and units at
 * the end, and fix typos sparingly once a lesson has shipped.
 */

export type CourseWord = {
  /** the word in the target language */
  text: string;
  en: string;
  /** romanisation, for non-Latin scripts in early units */
  roman?: string;
  /** shown on the intro card: regional variants, gender quirks */
  note?: string;
  /** other spellings accepted when typing */
  alts?: string[];
};

export type CoursePhrase = {
  text: string;
  en: string;
  roman?: string;
};

export type CourseLesson = {
  key: string;
  unit: number;
  position: number;
  title: string;
  title_en: string;
  /** a short grammar / culture note; supports **bold** and *italic* */
  tip?: string;
  words: CourseWord[];
  phrases: CoursePhrase[];
  xp_reward: number;
};

export type CourseUnit = {
  n: number;
  title: string;
  title_en: string;
  /** Material Symbols name */
  icon: string;
  /** one line under the unit title */
  goal?: string;
  lessons: CourseLesson[];
};

export type Course = {
  lang: LangCode;
  units: CourseUnit[];
  /** every lesson in course order */
  lessons: CourseLesson[];
  /** every word by key (first lesson that teaches it wins) */
  words: Map<string, CourseWord>;
};

export type LessonDraft = Omit<CourseLesson, "key" | "unit" | "position" | "xp_reward">;
export type UnitDraft = Omit<CourseUnit, "n" | "lessons"> & { lessons: LessonDraft[] };

/** Words and phrases met so far: where distractors and spare tiles come from. */
export type Pool = { words: CourseWord[]; phrases: CoursePhrase[] };
