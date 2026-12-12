"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { Icon, type IconName } from "@/components/ui/icon";

/**
 * The floating glass tab bar (iOS 26 style): Today · Learn · Practice · You.
 *
 * Learn opens the active path, so every course, the Inburgering hub, its
 * exam tracks and the Settle tools all belong to the Learn tab. `TAB_OWNER`
 * maps every route onto the tab that owns it, so a screen opened from a hub
 * still lights the right tab.
 */
export const TABS: { id: string; href: string; icon: IconName; iconOn: IconName; label: string }[] = [
  { id: "home", href: "/dashboard", icon: "home", iconOn: "homeFill", label: "Today" },
  { id: "learn", href: "/learn", icon: "route", iconOn: "route", label: "Learn" },
  { id: "practice", href: "/practice", icon: "dumbbell", iconOn: "dumbbell", label: "Practice" },
  { id: "profile", href: "/profile", icon: "person", iconOn: "personFill", label: "You" },
];

/** Longest prefix wins, so `/settle/30-ruling` resolves before `/settle`. */
const TAB_OWNER: [string, string][] = [
  ["/dashboard", "home"],
  ["/learn", "learn"],
  ["/exam", "learn"],
  ["/lessons", "learn"],
  ["/writing", "learn"],
  ["/listening", "learn"],
  ["/speaking", "learn"],
  ["/spanish", "learn"],
  ["/vocabulary", "learn"],
  ["/reading", "learn"],
  ["/knm", "learn"],
  ["/settle", "learn"],
  ["/guides", "learn"],
  ["/practice", "practice"],
  ["/profile", "profile"],
  ["/paths", "profile"],
];

export function ownerFor(pathname: string): string | null {
  let best: string | null = null;
  let bestLen = 0;
  for (const [prefix, id] of TAB_OWNER) {
    if ((pathname === prefix || pathname.startsWith(`${prefix}/`)) && prefix.length > bestLen) {
      best = id;
      bestLen = prefix.length;
    }
  }
  return best;
}

export function MobileNav() {
  const pathname = usePathname();
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const active = ownerFor(pathname);

  return (
    <nav
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        width: "100%",
        zIndex: 50,
        pointerEvents: "none",
        padding: "0 16px calc(var(--app-safe-bottom, 0px) + 10px)",
        justifyContent: "center",
      }}
      className="dp-tabbar"
      aria-label="Main navigation"
    >
      <div
        className="dp-glass"
        style={{
          pointerEvents: "auto",
          width: "100%",
          maxWidth: 420,
          height: 64,
          display: "flex",
          alignItems: "center",
          border: `0.5px solid ${c.glassBorder}`,
          borderRadius: 32,
          boxShadow: c.shadow,
          padding: "0 6px",
        }}
      >
        {TABS.map(({ id, href, icon, iconOn, label }) => {
          const on = active === id;
          return (
            <Link
              key={id}
              href={href}
              aria-current={on ? "page" : undefined}
              style={{
                flex: 1,
                height: 54,
                background: on ? c.navActiveBg : "transparent",
                borderRadius: 27,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                textDecoration: "none",
                color: on ? c.navActiveText : c.navInactiveText,
                transition: "background 0.25s",
              }}
            >
              <Icon name={on ? iconOn : icon} size={24} strokeWidth={on ? 2.4 : 2} />
              <span style={{ fontFamily: font.headline, fontSize: 10.5, fontWeight: on ? 700 : 600 }}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
