import type { SpeakingWordResult } from "@/lib/supabase/types";

/**
 * Word-level comparison of what a recogniser heard against the phrase the
 * learner was asked to say. Pure, so it runs anywhere (and is easy to check
 * from a script).
 *
 * Matching is exact after normalisation (case, accents, punctuation, hyphens)
 * on purpose: minimal pairs like man/maan differ by one letter, and that
 * letter is the whole point of the drill.
 *
 * Two allowances keep correct speech from being marked wrong:
 *  - numbers: recognisers write "vijf" as "5" and "negentien negentig" as
 *    "1990", so a spelled-out number word matches a numeric token, and a run
 *    of number / time words ("tien over drie", "twee uur") next to a numeric
 *    match is absorbed into it;
 *  - compounds: "havermelk" heard as "haver melk" is re-joined.
 *
 * Dutch by default; other courses pass their language code ("es", "ko"),
 * which swaps in that language's number and time words ("son las dos y
 * media" heard as "son las 2:30"). Unknown codes simply get no number
 * allowance.
 */

/** A language code; number-word allowances exist for nl, es and ko. */
export type MatchLang = string;

const NUMBER_WORDS: Record<string, RegExp> = {
  nl: /^(?:een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf|dertien|veertien|vijftien|zestien|zeventien|achttien|negentien|twintig|dertig|veertig|vijftig|zestig|zeventig|tachtig|negentig|honderd|duizend|nul|en)+$/,
  // Accents are already stripped by norm(): dieciséis -> dieciseis.
  es: /^(?:cero|uno|una|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci[a-z]+|veinti[a-z]+|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|cientos|doscientos|quinientos|mil)$/,
  // Sino-Korean (일 이 삼 …) and native (하나 둘 셋 …, 한 두 세 네 before counters).
  ko: /^(?:영|공|일|이|삼|사|오|육|칠|팔|구|십|백|천|만|하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|열|스물|한|두|세|네)+$/,
};
const TIME_WORDS: Record<string, Set<string>> = {
  nl: new Set(["over", "voor", "half", "kwart", "uur"]),
  es: new Set(["y", "media", "cuarto", "menos", "punto"]),
  ko: new Set(["시", "분", "반", "원", "잔", "개"]),
};
// The connective "en" / "y" alone is not a number.
const CONNECTIVE: Record<string, string> = { nl: "en", es: "y" };
const NO_NUMBERS = /^$/;
const NO_TIME = new Set<string>();

/**
 * Lower-case, accents off, letters / digits / ":" only. Re-composed to NFC
 * afterwards so non-Latin scripts (Hangul) survive as whole syllables.
 */
function norm(token: string): string {
  return token
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}:]/gu, "");
}

const isNumeric = (t: string) => /\d/.test(t);

export function scoreAgainstReference(
  referenceText: string,
  heardText: string,
  lang: MatchLang = "nl",
): { pron: number; words: SpeakingWordResult[] } {
  const numberWords = NUMBER_WORDS[lang] ?? NO_NUMBERS;
  const isNumberWord = (t: string) => t !== "" && t !== CONNECTIVE[lang] && numberWords.test(t);
  const eq = (ref: string, heard: string) => ref === heard || (isNumberWord(ref) && isNumeric(heard));
  const timeWords = TIME_WORDS[lang] ?? NO_TIME;

  const refTokens = referenceText.split(/\s+/).filter(Boolean);
  const ref = refTokens.map(norm);
  const refSet = new Set(ref);

  // Heard tokens, with split compounds re-joined when the join is a reference word.
  // And the reverse: two reference words heard as one ("한 잔" as "한잔").
  const pairs = new Map<string, [string, string]>();
  for (let i = 0; i + 1 < ref.length; i++) pairs.set(ref[i] + ref[i + 1], [ref[i], ref[i + 1]]);
  const raw = heardText
    .split(/\s+/)
    .map(norm)
    .filter(Boolean)
    .flatMap((t) => (!refSet.has(t) && pairs.has(t) ? pairs.get(t)! : [t]));
  const heard: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const joined = raw[i] + (raw[i + 1] ?? "");
    if (i + 1 < raw.length && refSet.has(joined) && !refSet.has(raw[i])) {
      heard.push(joined);
      i++;
    } else {
      heard.push(raw[i]);
    }
  }

  // Longest common subsequence alignment.
  const n = ref.length;
  const m = heard.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = eq(ref[i], heard[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const matchedTo: number[] = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (eq(ref[i], heard[j])) {
      matchedTo[i] = j;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  // Absorb number / time words around a number that matched a digit token.
  const ok = matchedTo.map((j) => j >= 0);
  for (let i = 0; i < n; i++) {
    if (!(ok[i] && isNumeric(heard[matchedTo[i]] ?? ""))) continue;
    for (const dir of [-1, 1]) {
      for (let k = i + dir; k >= 0 && k < n && !ok[k]; k += dir) {
        if (isNumberWord(ref[k]) || timeWords.has(ref[k])) ok[k] = true;
        else break;
      }
    }
  }

  const words: SpeakingWordResult[] = ref.map((w, i) => {
    // A token that normalises to nothing (stray punctuation) can't be missed.
    const understood = w === "" || ok[i];
    return {
      word: w || refTokens[i],
      accuracy: understood ? 100 : 0,
      errorType: understood ? "None" : "Mispronunciation",
    };
  });
  const scorable = words.length || 1;
  const pron = Math.round((words.filter((w) => w.accuracy === 100).length / scorable) * 100);
  return { pron, words };
}
