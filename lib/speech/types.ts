import type { SpeakingWordResult } from "@/lib/supabase/types";

/**
 * One scored utterance, from either engine:
 *  - azure:   Pronunciation Assessment — per-word accuracy of the sounds
 *  - browser: built-in speech recognition — per-word understood (100) or not (0)
 */
export type PronResult = {
  engine: "azure" | "browser";
  /** overall score, 0–100 */
  pron: number;
  accuracy: number;
  /** Azure only */
  fluency: number | null;
  /** Azure only */
  completeness: number | null;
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
 *  - speech_service: the browser's own speech recogniser couldn't reach its
 *    cloud service (Arc, Brave, Opera and Vivaldi ship without one; VPNs and
 *    blockers can cut it off; or the device is offline)
 *  - no_speech: Azure heard nothing it could match
 *  - denied: the user (or the OS) refused the microphone
 *  - unsupported: no getUserMedia in this browser
 */
export type SpeechErrorCode =
  | "unconfigured"
  | "quota"
  | "unauthenticated"
  | "network"
  | "speech_service"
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
