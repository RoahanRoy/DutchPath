import type { LangCode } from "@/lib/languages";
import { DUTCH } from "./nl";
import { KOREAN } from "./ko";
import { SPANISH } from "./es";
import type { Course } from "./types";

/**
 * Every course, by language code. Adding a language: write its course file
 * next to these and add it here (and to `lib/languages.ts`).
 */
const COURSES: Record<LangCode, Course> = {
  ko: KOREAN,
  nl: DUTCH,
  es: SPANISH,
};

export function getCourse(lang: LangCode): Course {
  return COURSES[lang];
}

export { wordKey, lessonByKey, poolUpTo, LESSON_KEY } from "./build";
export type { Course, CourseLesson, CourseUnit, CourseWord, CoursePhrase, Pool } from "./types";
