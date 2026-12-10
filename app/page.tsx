import { redirect } from "next/navigation";
import { getProfile } from "@/lib/supabase/server";
import { MarketingHeader } from "@/components/marketing/marketing-header";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { Landing } from "@/components/marketing/landing";

/**
 * "/" — signed-in learners go straight to Today (or onboarding); everyone
 * else gets the landing page. Reading the session makes this route dynamic,
 * which is fine: it is one cheap local JWT check.
 */
export default async function Home() {
  const profile = await getProfile();
  if (profile) redirect(profile.username ? "/dashboard" : "/onboarding");
  return (
    <div lang="en" style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--background)", color: "var(--on-surface)" }}>
      <MarketingHeader />
      <main id="main-content" style={{ flex: 1 }}>
        <Landing />
      </main>
      <MarketingFooter />
    </div>
  );
}
