"use client";

import { SpeechError, type SpeechErrorCode } from "./types";

/**
 * Client-side cache for the short-lived Azure Speech token minted by
 * /api/speech/token. Azure tokens live 10 minutes; we reuse one for 9, so a
 * whole practice session costs one claim against the user's daily allowance.
 *
 * `scoringBlocked` remembers a hard "no" (server not configured, daily quota
 * used up) for the rest of the page's life so every following item goes
 * straight to self-compare instead of re-asking the server.
 */

const TOKEN_TTL_MS = 9 * 60 * 1000;

let cached: { token: string; region: string; expiresAt: number } | null = null;
let inflight: Promise<{ token: string; region: string }> | null = null;
let blocked: SpeechErrorCode | null = null;

export function scoringBlocked(): SpeechErrorCode | null {
  return blocked;
}

export function blockScoring(code: SpeechErrorCode) {
  blocked = code;
}

export function invalidateSpeechToken() {
  cached = null;
}

export async function getSpeechToken(): Promise<{ token: string; region: string }> {
  if (blocked) throw new SpeechError(blocked);
  if (cached && Date.now() < cached.expiresAt) return cached;
  if (inflight) return inflight;

  inflight = (async () => {
    let res: Response;
    try {
      res = await fetch("/api/speech/token", { method: "POST", cache: "no-store" });
    } catch {
      throw new SpeechError("network");
    }
    if (res.status === 401) throw new SpeechError("unauthenticated");
    if (res.status === 429) {
      blocked = "quota";
      throw new SpeechError("quota");
    }
    if (res.status === 503) {
      blocked = "unconfigured";
      throw new SpeechError("unconfigured");
    }
    if (!res.ok) throw new SpeechError("network");
    const body = (await res.json()) as { token?: string; region?: string };
    if (!body.token || !body.region) throw new SpeechError("network");
    cached = { token: body.token, region: body.region, expiresAt: Date.now() + TOKEN_TTL_MS };
    return cached;
  })();

  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}
