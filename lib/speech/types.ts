import type { SpeakingWordResult } from "@/lib/supabase/types";

/** Normalised Azure Pronunciation Assessment result for one utterance. */
export type PronResult = {
  /** overall pronunciation score, 0–100 */
  pron: number;
  accuracy: number;
  fluency: number;
  completeness: number;
  words: SpeakingWordResult[];
  /** what the recogniser heard */
  recognized: string;
};

/**
 * Why scoring didn't happen.
 *  - unconfigured: no Azure key on the server (503)
 *  - quota: the user's daily allowance is used up (429)
 *  - unauthenticated: no session (401)
 *  - network: the token route or Azure failed / timed out
 *  - no_speech: Azure heard nothing it could match
 *  - denied: the user (or the OS) refused the microphone
 *  - unsupported: no getUserMedia in this browser
 */
export type SpeechErrorCode =
  | "unconfigured"
  | "quota"
  | "unauthenticated"
  | "network"
  | "no_speech"
  | "denied"
  | "unsupported";

export class SpeechError extends Error {
  constructor(public code: SpeechErrorCode, message?: string) {
    super(message ?? code);
    this.name = "SpeechError";
  }
}

/** What a single practice item hands back to its player. */
export type ItemOutcome =
  | { scored: true; result: PronResult; tries: number }
  | { scored: false; tries: number };
