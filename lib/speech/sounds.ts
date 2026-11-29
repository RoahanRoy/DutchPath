/**
 * The Dutch sounds the Speaking track coaches, and a spelling-based detector.
 *
 * Shared by the seed script (to tag phrase / role-play items) and the speaking
 * map (to attribute per-word Azure accuracy to a sound for "tricky sounds").
 * Only spellings that map unambiguously to one sound are detected — short vs
 * long single vowels (man vs water) can't be told apart from spelling, so the
 * a/e/o/u, r and v tags only ever come from hand-tagged sound drills.
 *
 * Pure and dependency-free: safe on server, client and in scripts.
 */

export const SOUND_LABELS: Record<string, string> = {
  a: "short a",
  aa: "long aa",
  e: "short e",
  ee: "long ee",
  o: "short o",
  oo: "long oo",
  u: "short u",
  uu: "uu",
  oe: "oe",
  eu: "eu",
  ie: "ie",
  g: "g / ch",
  sch: "sch",
  ui: "ui",
  ij: "ij / ei",
  ou: "ou / au",
  r: "r",
  w: "w",
  v: "v",
};

export function soundsInText(text: string): string[] {
  const t = text.toLowerCase();
  const tags = new Set<string>();
  if (/sch/.test(t)) tags.add("sch");
  if (/g|(?<!s)ch/.test(t)) tags.add("g");
  if (/ui/.test(t)) tags.add("ui");
  if (/ij|ei/.test(t)) tags.add("ij");
  if (/ou|au/.test(t)) tags.add("ou");
  if (/eu/.test(t)) tags.add("eu");
  if (/uu/.test(t)) tags.add("uu");
  if (/oe/.test(t)) tags.add("oe");
  if (/aa/.test(t)) tags.add("aa");
  if (/ee/.test(t)) tags.add("ee");
  if (/oo/.test(t)) tags.add("oo");
  if (/(?<![aeiou])ie/.test(t)) tags.add("ie");
  if (/\bw/.test(t)) tags.add("w");
  return [...tags];
}
