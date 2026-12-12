"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { Icon } from "@/components/ui/icon";
import { TABS, ownerFor } from "@/components/nav/mobile-nav";

/**
 * The desktop bar (from `md` up), in the same iOS style as the phone's tab
 * bar: the Parley mark and the four tabs (Today · Learn · Practice · You) as
 * pills. Streak, level and sign-out live on the screens
 * themselves (the path header, Exam prep, You), so nothing is shown twice.
 *
 * Its height is `--app-top` in globals.css; keep the two in step.
 */
export function TopNav() {
  const pathname = usePathname();
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const active = ownerFor(pathname);

  return (
    <header
      className="hidden md:block dp-glass"
      style={{
        position: "sticky", top: 0, zIndex: 50, height: 64,
        background: c.glassBackground,
        borderBottom: `0.5px solid ${c.glassBorder}`,
        fontFamily: font.headline,
        transition: "background 0.3s",
      }}
    >
      <div style={{ height: "100%", maxWidth: 1100, margin: "0 auto", padding: "0 20px", display: "flex", alignItems: "center", gap: 16 }}>
        <Link href="/dashboard" aria-label="Parley, Today" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: c.ink, flex: "1 1 0" }}>
          <span style={{ width: 34, height: 34, borderRadius: 11, background: c.coFill, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "inset 0 -3px 0 rgba(0,0,0,.2)" }}>
            <Icon name="route" size={19} strokeWidth={2.4} />
          </span>
          <span style={{ fontFamily: font.body, fontWeight: 900, fontSize: 20 }}>Parley</span>
        </Link>

        <nav aria-label="Main navigation" style={{ display: "flex", gap: 4, padding: 4, borderRadius: 24, background: c.fill }}>
          {TABS.map((tab) => {
            const on = active === tab.id;
            return (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className="tap-shrink"
                style={{
                  height: 36, padding: "0 16px", borderRadius: 18, display: "flex", alignItems: "center", gap: 7,
                  textDecoration: "none", fontSize: 14, fontWeight: 600,
                  background: on ? c.card : "transparent", color: on ? c.co : c.ink,
                  boxShadow: on ? "0 1px 3px rgba(0,0,0,.12)" : "none",
                }}
              >
                <Icon name={on ? tab.iconOn : tab.icon} size={18} />
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {/* Balances the mark so the tabs sit in the middle. */}
        <div style={{ flex: "1 1 0" }} />
      </div>
    </header>
  );
}
