import { redirect } from "next/navigation";
import { createClient, getProfile } from "@/lib/supabase/server";
import type { UserPath } from "@/lib/supabase/types";
import { isPathId, type PathId } from "@/lib/languages";
import { PathsClient } from "./paths-client";

/** Pick which paths to follow: any languages, and/or the Inburgering exam. */
export default async function PathsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const supabase = await createClient();
  const { data } = await supabase.from("user_paths").select("path,position").eq("user_id", profile.id);
  const chosen = ((data ?? []) as Pick<UserPath, "path" | "position">[]).map((r) => r.path).filter(isPathId) as PathId[];
  return <PathsClient initial={chosen} activePath={isPathId(profile.active_path) ? profile.active_path : null} />;
}
