/**
 * The language registry: every language Parley teaches, in one place.
 *
 * Adding a language is two steps and no migration:
 *   1. add an entry here (code, names, colours, voice, typing rules);
 *   2. add its course under `lib/courses/` and register it in
 *      `lib/courses/index.ts`.
 * Progress tables (`user_course_progress`, `user_course_words`,
 * `user_paths`) are keyed by the `code` string, so a new code needs no new
 * tables. Codes are lower-case ISO 639-1 where one exists.
 *
 * A *path* is what the learner picks in onboarding and switches between in
 * the app: one per language, plus the Inburgering exam path ("exam"), which
 * wraps the older Dutch exam tracks and the Settle tools.
 *
 * Pure data, no React and no Supabase: safe on server and client.
 */

export const LANG_CODES = ["ko", "nl", "es"] as const;
export type LangCode = (typeof LANG_CODES)[number];

export const EXAM_PATH = "exam" as const;
export type PathId = LangCode | typeof EXAM_PATH;

/** One colour role in both appearances. `fill` carries white text at ≥ 4.5:1. */
export type Tint = {
  light: { fill: string; deep: string; soft: string; ink: string };
  dark: { fill: string; deep: string; soft: string; ink: string };
};

export type LanguageDef = {
  code: LangCode;
  /** English name, used in the UI */
  name: string;
  /** the language's own name for itself */
  native: string;
  /** a short hello, shown on onboarding tiles */
  hello: string;
  /** two or three characters for the small square badge */
  badge: string;
  /** what the course teaches, one line */
  tagline: string;
  /** BCP-47 tag for the device voice and speech recognition */
  speech: string;
  /** `lang` attribute for target-language text */
  htmlLang: string;
  script: "latin" | "hangul";
  /** CSS font stack for target-language text */
  font: string;
  tint: Tint;
  typing: {
    /**
     * Whether typed answers are asked for. Off for scripts most learners
     * can't type yet (Hangul): those get syllable tiles instead.
     */
    enabled: boolean;
    /** accents may be missing or wrong, with a note */
    foldAccents: boolean;
    /** articles a typed answer may leave out, with a note */
    articles: RegExp | null;
    /** characters stripped as punctuation before comparing */
    punctuation: RegExp;
  };
  /** romanisation is shown up to and including this unit (0 = never) */
  romanUntilUnit: number;
};

const LATIN_FONT = "ui-rounded, 'SF Pro Rounded', Nunito, system-ui, -apple-system, sans-serif";
const HANGUL_FONT = "'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif";

export const LANGUAGES: Record<LangCode, LanguageDef> = {
  ko: {
    code: "ko",
    name: "Korean",
    native: "한국어",
    hello: "안녕",
    badge: "한",
    tagline: "Hangul first, then daily talk",
    speech: "ko-KR",
    htmlLang: "ko",
    script: "hangul",
    font: HANGUL_FONT,
    tint: {
      light: { fill: "#5B4FE0", deep: "#4033B8", soft: "#ECEAFE", ink: "#3B30B5" },
      dark: { fill: "#6156E8", deep: "#3F35B0", soft: "rgba(123,112,255,0.22)", ink: "#C4BFFF" },
    },
    typing: { enabled: false, foldAccents: false, articles: null, punctuation: /[?!.,;:"'“”…~]/g },
    romanUntilUnit: 2,
  },
  nl: {
    code: "nl",
    name: "Dutch",
    native: "Nederlands",
    hello: "Hoi",
    badge: "Nl",
    tagline: "Everyday Dutch, from zero",
    speech: "nl-NL",
    htmlLang: "nl",
    script: "latin",
    font: LATIN_FONT,
    tint: {
      light: { fill: "#C8460C", deep: "#9E3709", soft: "#FFEDE3", ink: "#9A3A08" },
      dark: { fill: "#C8460C", deep: "#8A3007", soft: "rgba(255,138,42,0.18)", ink: "#FFB577" },
    },
    typing: { enabled: true, foldAccents: true, articles: /^(de|het|een) /, punctuation: /[?!.,;:"'“”«»…]/g },
    romanUntilUnit: 0,
  },
  es: {
    code: "es",
    name: "Spanish",
    native: "Español",
    hello: "Hola",
    badge: "Es",
    tagline: "Spain Spanish, from zero",
    speech: "es-ES",
    htmlLang: "es",
    script: "latin",
    font: LATIN_FONT,
    tint: {
      light: { fill: "#D42A63", deep: "#A8204E", soft: "#FDE6EE", ink: "#A01B4B" },
      dark: { fill: "#D42A63", deep: "#8F1B42", soft: "rgba(255,92,143,0.18)", ink: "#FF9DBB" },
    },
    typing: {
      enabled: true,
      foldAccents: true,
      articles: /^(el|la|los|las|un|una|unos|unas) /,
      punctuation: /[¿¡?!.,;:"'“”«»…]/g,
    },
    romanUntilUnit: 0,
  },
};

/** The exam path's colour (teal), shared by the Inburgering hub and Settle. */
export const EXAM_TINT: Tint = {
  light: { fill: "#0B7A73", deep: "#085C56", soft: "#DCF3F1", ink: "#066B65" },
  dark: { fill: "#0B7A73", deep: "#06514C", soft: "rgba(46,196,185,0.18)", ink: "#7FE0D8" },
};

export function isLangCode(x: unknown): x is LangCode {
  return typeof x === "string" && (LANG_CODES as readonly string[]).includes(x);
}

export function isPathId(x: unknown): x is PathId {
  return x === EXAM_PATH || isLangCode(x);
}

export function getLanguage(code: LangCode): LanguageDef {
  return LANGUAGES[code];
}

/** The tint for a path in the current appearance. */
export function pathTint(path: PathId, isDark: boolean) {
  const t = path === EXAM_PATH ? EXAM_TINT : LANGUAGES[path].tint;
  return isDark ? t.dark : t.light;
}

/** Display name for a path. */
export function pathName(path: PathId): string {
  return path === EXAM_PATH ? "Inburgering" : LANGUAGES[path].name;
}

/** Where a path lives in the app. */
export function pathHref(path: PathId): string {
  return path === EXAM_PATH ? "/exam" : `/learn/${path}`;
}
