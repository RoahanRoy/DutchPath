"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { EXAM_PATH, LANGUAGES, LANG_CODES, pathHref, pathTint, type PathId } from "@/lib/languages";
import { Screen, primaryButton, screenTopPad } from "@/components/ui/screen";
import { Icon } from "@/components/ui/icon";

const ORDER: PathId[] = [...LANG_CODES, EXAM_PATH];

const COPY: Record<string, { title: string; sub: string; hello?: string }> = {
  exam: { title: "Inburgering exam", sub: "A2 · B1 · KNM · settle-in tools" },
};

/**
 * Choose paths (onboarding step and "Add or remove paths"). Adding inserts a
 * user_paths row; removing deletes it. Course progress lives in its own
 * tables, so a removed path keeps its history and comes back intact.
 */
export function PathsClient({ initial, activePath }: { initial: PathId[]; activePath: PathId | null }) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const profile = useAppStore((s) => s.profile);
  const [chosen, setChosen] = useState<Set<PathId>>(new Set(initial.length ? initial : ["ko", "nl"]));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstTime = initial.length === 0;

  const toggle = (p: PathId) => {
    const next = new Set(chosen);
    if (next.has(p)) next.delete(p);
    else next.add(p);
    setChosen(next);
  };

  const save = async () => {
    if (!profile || chosen.size === 0 || saving) return;
    setSaving(true);
    setError(null);
    const add = ORDER.filter((p) => chosen.has(p) && !initial.includes(p));
    const drop = initial.filter((p) => !chosen.has(p));
    const sb = supabase as unknown as {
      from: (t: string) => {
        insert: (r: unknown) => Promise<{ error: unknown }>;
        delete: () => { eq: (k: string, v: string) => { in: (k: string, v: string[]) => Promise<{ error: unknown }> } };
        update: (r: unknown) => { eq: (k: string, v: string) => Promise<{ error: unknown }> };
      };
    };
    const ops: Promise<{ error: unknown }>[] = [];
    if (add.length) ops.push(sb.from("user_paths").insert(add.map((p) => ({ user_id: profile.id, path: p, position: ORDER.indexOf(p) }))));
    if (drop.length) ops.push(sb.from("user_paths").delete().eq("user_id", profile.id).in("path", drop));
    const keep = ORDER.filter((p) => chosen.has(p));
    const active = activePath && chosen.has(activePath) ? activePath : keep[0];
    if (active !== activePath) ops.push(sb.from("profiles").update({ active_path: active }).eq("id", profile.id));
    const results = await Promise.all(ops);
    const failed = results.find((r) => r.error);
    if (failed) {
      console.error("paths save failed", failed.error);
      setError("Couldn't save. Check your connection and try again.");
      setSaving(false);
      return;
    }
    router.push(firstTime ? pathHref(active) : "/dashboard");
    router.refresh();
  };

  return (
    <Screen immersive style={{ minHeight: "100dvh", background: c.background }}>
      <div style={{ padding: `${screenTopPad} 20px calc(var(--app-safe-bottom, 0px) + 24px)`, display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, height: 32 }}>
          <span style={{ width: 30, height: 30, borderRadius: 9, background: c.coFill, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="route" size={18} strokeWidth={2.4} />
          </span>
          <span style={{ fontFamily: font.body, fontWeight: 900, fontSize: 18, color: c.ink }}>Parley</span>
          <div style={{ flex: 1 }} />
          {firstTime && (
            <div role="img" aria-label="Step 4 of 4" style={{ display: "flex", gap: 4 }}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} style={{ width: i === 3 ? 22 : 14, height: 6, borderRadius: 3, background: i === 3 ? c.coFill : c.fill }} />
              ))}
            </div>
          )}
          {!firstTime && (
            <button type="button" onClick={() => router.back()} style={{ border: "none", background: "none", color: c.co, fontSize: 17, cursor: "pointer" }}>
              Cancel
            </button>
          )}
        </div>

        <h1 style={{ margin: "26px 0 0", fontFamily: font.body, fontWeight: 800, fontSize: 30, lineHeight: "36px", letterSpacing: "-0.4px", color: c.ink }}>
          What do you want to learn?
        </h1>
        <p style={{ margin: "8px 0 0", fontSize: 16, lineHeight: "22px", color: c.ink45 }}>Pick one or more. Add or drop a path any time.</p>

        <div role="group" aria-label="Paths" style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 12 }}>
          {ORDER.map((p) => {
            const on = chosen.has(p);
            const t = pathTint(p, isDark);
            const lang = p === EXAM_PATH ? null : LANGUAGES[p];
            return (
              <button
                key={p}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(p)}
                className="tap-shrink"
                style={{
                  width: "100%", minHeight: 84, padding: "0 16px 0 14px", borderRadius: 22, cursor: "pointer",
                  border: `2.5px solid ${on ? t.fill : "transparent"}`, background: c.card,
                  boxShadow: `inset 0 -3px 0 ${c.line}`, display: "flex", alignItems: "center", gap: 14, textAlign: "left", color: c.ink,
                }}
              >
                <span
                  lang={lang?.htmlLang}
                  style={{ width: 52, height: 52, flex: "none", borderRadius: 15, background: t.soft, color: t.ink, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: lang?.font ?? font.body, fontWeight: 800, fontSize: 17 }}
                >
                  {lang ? lang.hello : <Icon name="shield" size={26} strokeWidth={2.2} />}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontFamily: font.body, fontWeight: 800, fontSize: 18, lineHeight: "23px" }}>{lang ? lang.name : COPY.exam.title}</span>
                  <span style={{ display: "block", fontSize: 14, lineHeight: "19px", color: c.ink45 }}>{lang ? lang.tagline : COPY.exam.sub}</span>
                </span>
                <span style={{ width: 28, height: 28, flex: "none", borderRadius: 14, border: `2px solid ${on ? t.fill : c.line}`, background: on ? t.fill : "transparent", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
                  {on && <Icon name="check" size={14} strokeWidth={3.6} />}
                </span>
              </button>
            );
          })}
        </div>

        {!firstTime && <p style={{ margin: "14px 4px 0", fontSize: 13, lineHeight: "18px", color: c.ink45 }}>Dropping a path keeps your progress. Add it back any time.</p>}
        {error && <p role="alert" style={{ margin: "12px 4px 0", fontSize: 14, color: c.rd }}>{error}</p>}

        <div style={{ flex: 1, minHeight: 24 }} />
        <button type="button" onClick={save} disabled={chosen.size === 0 || saving} className="tap-shrink" style={primaryButton(c, { disabled: chosen.size === 0 || saving })}>
          {saving ? "Saving…" : chosen.size === 0 ? "Pick at least one" : firstTime ? `Continue with ${chosen.size} path${chosen.size === 1 ? "" : "s"}` : "Save"}
        </button>
      </div>
    </Screen>
  );
}
