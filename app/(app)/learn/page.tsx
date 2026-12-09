import { redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";
import { pathHref } from "@/lib/languages";
import { getPathSummaries, resolveActivePath } from "@/lib/paths";

/**
 * The Learn tab opens the active path: a language's course map
 * (/learn/<code>) or the Inburgering exam hub (/exam). The old all-tracks
 * hub now lives at /exam; learn-client.tsx is kept but no longer rendered.
 */
export default async function LearnPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const supabase = await createClient();
  const active = resolveActivePath(profile, await getPathSummaries(supabase, profile));
  redirect(active ? pathHref(active) : "/paths");
}
