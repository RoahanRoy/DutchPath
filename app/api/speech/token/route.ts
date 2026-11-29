import { createClient, getClaims } from "@/lib/supabase/server";

/**
 * POST /api/speech/token — mints a 10-minute Azure Speech auth token for the
 * signed-in user so the browser can stream mic audio straight to Azure for
 * pronunciation scoring.
 *
 * This is the app's only API route, and it exists for one reason: the Azure
 * subscription key must never reach the client. Audio never touches this
 * server; only the token does.
 *
 *   401  no session
 *   403  cross-origin request
 *   429  daily allowance used (claim_speech_session → false)
 *   503  Azure not configured (AZURE_SPEECH_KEY / AZURE_SPEECH_REGION unset)
 *   502/504  Azure token endpoint failed / timed out
 */

const AZURE_TIMEOUT_MS = 3000;

export async function POST(request: Request) {
  // Cookies are SameSite=Lax, but be explicit: only our own pages may mint.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const claims = await getClaims();
  const userId = claims?.sub as string | undefined;
  if (!userId) return Response.json({ error: "unauthenticated" }, { status: 401 });

  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region || !/^[a-z0-9]+$/.test(region)) {
    return Response.json({ error: "unconfigured" }, { status: 503 });
  }

  // Count the session before minting. RLS-scoped client, so auth.uid() inside
  // the SECURITY DEFINER function is this user.
  const supabase = await createClient();
  const { data: allowed, error } = await (supabase as unknown as {
    rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: boolean | null; error: unknown }>;
  }).rpc("claim_speech_session", { p_user_id: userId });
  if (error) return Response.json({ error: "quota_check_failed" }, { status: 500 });
  if (!allowed) return Response.json({ error: "quota" }, { status: 429 });

  try {
    const res = await fetch(`https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`, {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": key, "Content-Length": "0" },
      cache: "no-store",
      signal: AbortSignal.timeout(AZURE_TIMEOUT_MS),
    });
    if (!res.ok) return Response.json({ error: "azure" }, { status: 502 });
    const token = await res.text();
    return Response.json({ token, region }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "azure_timeout" }, { status: 504 });
  }
}
