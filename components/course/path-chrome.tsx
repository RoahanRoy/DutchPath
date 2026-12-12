"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import { font, type Palette } from "@/lib/use-theme";
import { EXAM_PATH, LANGUAGES, pathHref, pathName, pathTint, type PathId } from "@/lib/languages";
import { Icon } from "@/components/ui/icon";

/**
 * The top-of-screen chrome shared by Today, Learn and Practice: the path
 * switcher pill (opens a bottom sheet), the streak pill and an optional
 * trailing control. Mirrors the design canvas's header row.
 */

/** What the switcher shows per path (built server-side by lib/paths.ts). */
export type PathChip = {
  path: PathId;
  pct: number | null;
  subtitle: string;
};

export function PathBadge({ path, isDark, size = 28 }: { path: PathId; isDark: boolean; size?: number }) {
  const t = pathTint(path, isDark);
  const base: CSSProperties = {
    width: size,
    height: size,
    flex: "none",
    borderRadius: Math.round(size * 0.32),
    background: t.fill,
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  };
  if (path === EXAM_PATH) {
    return (
      <span style={base} aria-hidden>
        <Icon name="shield" size={Math.round(size * 0.58)} strokeWidth={2.4} />
      </span>
    );
  }
  const lang = LANGUAGES[path];
  return (
    <span
      aria-hidden
      lang={lang.htmlLang}
      style={{
        ...base,
        fontFamily: lang.font,
        fontWeight: 800,
        fontSize: Math.round(size * (lang.badge.length > 1 && lang.script === "latin" ? 0.42 : 0.54)),
      }}
    >
      {lang.badge}
    </span>
  );
}

function pill(c: Palette): CSSProperties {
  return {
    height: 40,
    borderRadius: 20,
    background: c.card,
    boxShadow: c.shadowSoft,
    border: "none",
    color: c.ink,
    display: "flex",
    alignItems: "center",
    gap: 8,
    cursor: "pointer",
    textDecoration: "none",
    fontFamily: font.body,
    fontWeight: 800,
    fontSize: 16,
  };
}

export function StreakPill({ c, days }: { c: Palette; days: number }) {
  return (
    <div aria-label={`${days} day streak`} style={{ ...pill(c), padding: "0 12px 0 10px", gap: 4, cursor: "default" }}>
      <Icon name="flame" size={20} color={c.flame} />
      <span>{days}</span>
    </div>
  );
}

export function PathHeader({
  c,
  isDark,
  current,
  paths,
  streak,
  before,
  trailing,
  showStreak = true,
}: {
  c: Palette;
  isDark: boolean;
  current: PathId | null;
  paths: PathChip[];
  streak: number;
  /** a control placed before the streak pill */
  before?: ReactNode;
  trailing?: ReactNode;
  showStreak?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: 40 }}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={current ? `Switch path, current ${pathName(current)}` : "Choose a path"}
          className="tap-shrink"
          style={{ ...pill(c), padding: current ? "0 12px 0 6px" : "0 14px" }}
        >
          {current && <PathBadge path={current} isDark={isDark} />}
          <span>{current ? pathName(current) : "Choose a path"}</span>
          <Icon name="chevronDown" size={14} strokeWidth={2.6} />
        </button>
        <div style={{ flex: 1 }} />
        {before}
        {showStreak && <StreakPill c={c} days={streak} />}
        {trailing}
      </div>
      {open && <PathSheet c={c} isDark={isDark} current={current} paths={paths} onClose={() => setOpen(false)} />}
    </>
  );
}

export function PathSheet({
  c,
  isDark,
  current,
  paths,
  onClose,
}: {
  c: Palette;
  isDark: boolean;
  current: PathId | null;
  paths: PathChip[];
  onClose: () => void;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const profile = useAppStore((s) => s.profile);
  const [busy, setBusy] = useState<PathId | null>(null);

  // Escape closes; the page behind doesn't scroll while the sheet is up.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const choose = async (path: PathId) => {
    if (busy) return;
    setBusy(path);
    if (profile?.id && path !== current) {
      const { error } = await supabase.from("profiles").update({ active_path: path } as never).eq("id", profile.id);
      if (error) console.error("active_path update failed", error);
    }
    onClose();
    router.push(pathHref(path));
    router.refresh();
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 80 }}>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="fm-fade-in"
        style={{ position: "absolute", inset: 0, border: "none", background: "rgba(0,0,0,.38)", cursor: "default" }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Your paths"
        className="dp-sheet"
        style={{
          position: "absolute",
          left: 8,
          right: 8,
          bottom: "calc(var(--app-safe-bottom, 0px) + 8px)",
          maxWidth: 444,
          margin: "0 auto",
          padding: "8px 16px 20px",
          borderRadius: 38,
          background: isDark ? "#1C1C1E" : "#F2F2F7",
          boxShadow: "0 -10px 40px rgba(0,0,0,.18)",
          fontFamily: font.headline,
          color: c.ink,
        }}
      >
        <div style={{ width: 36, height: 5, borderRadius: 3, background: c.ink25, margin: "0 auto", opacity: 0.6 }} />
        <div style={{ display: "flex", alignItems: "center", marginTop: 14, padding: "0 4px" }}>
          <h2 style={{ flex: 1, margin: 0, fontFamily: font.body, fontWeight: 800, fontSize: 22 }}>Your paths</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{ width: 32, height: 32, borderRadius: 16, border: "none", background: c.fill, color: c.ink45, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
          >
            <Icon name="close" size={14} strokeWidth={3} />
          </button>
        </div>

        <div style={{ marginTop: 16, borderRadius: 24, background: isDark ? "#2C2C2E" : "#FFFFFF", overflow: "hidden" }}>
          {paths.map((p, i) => {
            const t = pathTint(p.path, isDark);
            const on = p.path === current;
            return (
              <button
                key={p.path}
                type="button"
                onClick={() => choose(p.path)}
                disabled={!!busy}
                style={{
                  width: "100%", minHeight: 74, padding: "10px 16px", display: "flex", alignItems: "center", gap: 14,
                  border: "none", borderTop: i === 0 ? "none" : `0.5px solid ${c.line}`, background: "transparent",
                  color: c.ink, textAlign: "left", cursor: "pointer", fontFamily: font.headline,
                  opacity: busy && busy !== p.path ? 0.5 : 1,
                }}
              >
                <PathBadge path={p.path} isDark={isDark} size={42} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontFamily: font.body, fontWeight: 800, fontSize: 17, lineHeight: "22px" }}>{pathName(p.path)}</span>
                  <span style={{ display: "block", fontSize: 13, lineHeight: "17px", color: c.ink45 }}>{p.subtitle}</span>
                  {p.pct !== null && (
                    <span style={{ display: "block", marginTop: 6, height: 5, borderRadius: 3, background: c.fill }}>
                      <span style={{ display: "block", width: `${Math.max(2, p.pct)}%`, height: 5, borderRadius: 3, background: t.fill }} />
                    </span>
                  )}
                </span>
                <span style={{ width: 20, display: "flex", justifyContent: "center", color: c.co }}>
                  {on && <Icon name="check" size={20} strokeWidth={3} label="Current" />}
                </span>
              </button>
            );
          })}
          <Link
            href="/paths"
            onClick={onClose}
            style={{
              minHeight: 56, padding: "0 16px", display: "flex", alignItems: "center", gap: 14, color: c.co,
              textDecoration: "none", borderTop: paths.length ? `0.5px solid ${c.line}` : "none", fontSize: 17, fontWeight: 600,
            }}
          >
            <span style={{ width: 42, display: "flex", justifyContent: "center" }}>
              <Icon name="plus" size={22} strokeWidth={2.6} />
            </span>
            Add a path
          </Link>
        </div>
        <p style={{ margin: "12px 8px 0", fontSize: 13, lineHeight: "18px", color: c.ink45 }}>
          Your streak and daily goal count across every path.
        </p>
      </div>
    </div>
  );
}
