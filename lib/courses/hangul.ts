/**
 * Hangul letters (jamo) and syllable maths, for the Korean course's letter
 * chart. Pure data; no React.
 *
 * A precomposed syllable (U+AC00–U+D7A3) is
 *   0xAC00 + (initial × 21 + medial) × 28 + final
 * so its letters can be read back without any lookup table beyond these.
 */

const INITIALS = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const MEDIALS = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"];
const FINALS = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

/** Final clusters count as the single letters they are written with. */
const CLUSTER: Record<string, string[]> = {
  ㄳ: ["ㄱ", "ㅅ"], ㄵ: ["ㄴ", "ㅈ"], ㄶ: ["ㄴ", "ㅎ"], ㄺ: ["ㄹ", "ㄱ"], ㄻ: ["ㄹ", "ㅁ"], ㄼ: ["ㄹ", "ㅂ"],
  ㄽ: ["ㄹ", "ㅅ"], ㄾ: ["ㄹ", "ㅌ"], ㄿ: ["ㄹ", "ㅍ"], ㅀ: ["ㄹ", "ㅎ"], ㅄ: ["ㅂ", "ㅅ"],
};

/** The letters a piece of Korean text is written with. */
export function lettersIn(text: string): Set<string> {
  const out = new Set<string>();
  for (const ch of text.normalize("NFC")) {
    const code = ch.codePointAt(0)! - 0xac00;
    if (code < 0 || code > 11171) continue;
    out.add(INITIALS[Math.floor(code / 588)]);
    out.add(MEDIALS[Math.floor((code % 588) / 28)]);
    const fin = FINALS[code % 28];
    if (fin) for (const l of CLUSTER[fin] ?? [fin]) out.add(l);
  }
  return out;
}

/** Builds a syllable from letters (initial + vowel, optional final). */
export function compose(initial: string, medial: string, final = ""): string {
  const i = INITIALS.indexOf(initial);
  const m = MEDIALS.indexOf(medial);
  const f = FINALS.indexOf(final);
  if (i < 0 || m < 0 || f < 0) return initial + medial + final;
  return String.fromCodePoint(0xac00 + (i * 21 + m) * 28 + f);
}

export type Letter = {
  letter: string;
  /** Revised Romanization; two values where it changes with position */
  roman: string;
  /** a syllable to say it with: consonant + ㅏ, or ㅇ + vowel */
  sample: string;
};

const consonant = (letter: string, roman: string): Letter => ({ letter, roman, sample: compose(letter, "ㅏ") });
const vowel = (letter: string, roman: string): Letter => ({ letter, roman, sample: compose("ㅇ", letter) });

export const HANGUL_GROUPS: { title: string; note: string; letters: Letter[] }[] = [
  {
    title: "Consonants",
    note: "Shown with ㅏ so you can hear them.",
    letters: [
      consonant("ㄱ", "g/k"), consonant("ㄴ", "n"), consonant("ㄷ", "d/t"), consonant("ㄹ", "r/l"), consonant("ㅁ", "m"),
      consonant("ㅂ", "b/p"), consonant("ㅅ", "s"), consonant("ㅇ", "–/ng"), consonant("ㅈ", "j"), consonant("ㅊ", "ch"),
      consonant("ㅋ", "k"), consonant("ㅌ", "t"), consonant("ㅍ", "p"), consonant("ㅎ", "h"),
    ],
  },
  {
    title: "Vowels",
    note: "ㅇ in front is silent: it just fills the consonant's place.",
    letters: [
      vowel("ㅏ", "a"), vowel("ㅓ", "eo"), vowel("ㅗ", "o"), vowel("ㅜ", "u"), vowel("ㅡ", "eu"),
      vowel("ㅣ", "i"), vowel("ㅑ", "ya"), vowel("ㅕ", "yeo"), vowel("ㅛ", "yo"), vowel("ㅠ", "yu"),
    ],
  },
  {
    title: "Tense consonants",
    note: "Doubled letters: said tighter, with no puff of air.",
    letters: [consonant("ㄲ", "kk"), consonant("ㄸ", "tt"), consonant("ㅃ", "pp"), consonant("ㅆ", "ss"), consonant("ㅉ", "jj")],
  },
  {
    title: "Combined vowels",
    note: "Built from the basic vowels.",
    letters: [
      vowel("ㅐ", "ae"), vowel("ㅔ", "e"), vowel("ㅒ", "yae"), vowel("ㅖ", "ye"), vowel("ㅘ", "wa"), vowel("ㅙ", "wae"),
      vowel("ㅚ", "oe"), vowel("ㅝ", "wo"), vowel("ㅞ", "we"), vowel("ㅟ", "wi"), vowel("ㅢ", "ui"),
    ],
  },
];

export const HANGUL_LETTER_COUNT = HANGUL_GROUPS.reduce((n, g) => n + g.letters.length, 0);
