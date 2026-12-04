"use client";

import { useState } from "react";
import Link from "next/link";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { Screen, GlassHeader, Kicker, Card, Chip, primaryButton, secondaryButton } from "@/components/ui/screen";

/**
 * Spanish course map: a review card, then the units as a lesson path.
 * Availability is computed upstream; this only renders it.
 */

export type SpanishLessonSummary = {
  key: string;
  title: string;
  title_en: string;
  wordCount: number;
  /** the first few new words, for the detail sheet */
  words: string[];
  xp_reward: number;
  status: "locked" | "available" | "completed";
  best_score: number | null;
};

export type SpanishUnitSummary = {
  n: number;
  title: string;
  title_en: string;
  icon: string;
  lessons: SpanishLessonSummary[];
};

export function SpanishMapClient({
  units,
  dueCount,
  learnedCount,
  nextDueLabel,
}: {
  units: SpanishUnitSummary[];
  dueCount: number;
  learnedCount: number;
  /** "in 3 hours", computed on the server */
  nextDueLabel: string | null;
}) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const [selected, setSelected] = useState<SpanishLessonSummary | null>(null);

  const all = units.flatMap((u) => u.lessons);
  const doneCount = all.filter((l) => l.status === "completed").length;
  const current = all.find((l) => l.status === "available") ?? null;

  return (
    <Screen>
      <GlassHeader
        c={c}
        back="/learn"
        title={`Español · ${all.length} lessons`}
        trailing={<span style={{ fontSize: 11.5, fontWeight: 600, color: c.ink45, flex: "none" }}>{doneCount} done</span>}
      />

      <div style={{ padding: "18px 20px 10px", display: "flex", flexDirection: "column", gap: 14 }}>
        {/* ── Intro ── */}
        <div style={{ background: c.orSoft, borderRadius: 20, padding: 18 }}>
          <Kicker c={c} color={c.orInk} style={{ marginBottom: 8 }}>Spanish for beginners · A1</Kicker>
          <div style={{ fontFamily: font.body, fontSize: 24, lineHeight: 1.15, color: c.ink }}>
            {doneCount === 0 ? "¡Vamos! Let's start." : doneCount === all.length ? "¡Enhorabuena! Course complete." : "¡Sigue así! Keep going."}
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.5, color: c.ink70, marginTop: 8 }}>
            Everyday Spanish from Spain, in short lessons: meet new words, build sentences, listen and speak. Words you
            learn come back for review just before you&apos;d forget them.
          </div>
          {current && (
            <Link
              href={`/spanish/${current.key}`}
              style={{ ...primaryButton(c, { compact: true }), display: "block", textAlign: "center", textDecoration: "none", marginTop: 14 }}
            >
              {doneCount === 0 ? "Start lesson 1" : `Continue · ${current.title}`}
            </Link>
          )}
        </div>

        {/* ── Review ── */}
        {learnedCount > 0 && (
          <Card c={c} style={{ padding: 16, display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ width: 44, height: 44, flex: "none", borderRadius: 14, background: dueCount > 0 ? c.co : c.sunk, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span className="mso" style={{ fontSize: 22, color: dueCount > 0 ? "#fff" : c.ink45 }}>style</span>
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 14.5, fontWeight: 600, color: c.ink }}>
                {dueCount > 0 ? `${dueCount} word${dueCount === 1 ? "" : "s"} to review` : "All caught up"}
              </span>
              <span style={{ display: "block", fontSize: 12, color: c.ink45, marginTop: 2 }}>
                {learnedCount} words learned
                {dueCount === 0 && nextDueLabel ? ` · next review ${nextDueLabel}` : ""}
              </span>
            </span>
            {dueCount > 0 && (
              <Link href="/spanish/review" className="tap-shrink" style={{ ...primaryButton(c, { compact: true }), width: "auto", padding: "10px 16px", textDecoration: "none", fontSize: 13 }}>
                Review
              </Link>
            )}
          </Card>
        )}

        {/* ── Units ── */}
        {units.map((unit) => {
          const unitDone = unit.lessons.filter((l) => l.status === "completed").length;
          return (
            <div key={unit.n} style={{ marginTop: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                <span className="mso" style={{ fontSize: 16, color: c.ink45 }}>{unit.icon}</span>
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: c.ink45 }}>
                  Unidad {unit.n} · {unit.title} · {unit.title_en}
                </span>
                <span style={{ flex: 1, height: 1, background: c.line }} />
                <span style={{ fontSize: 10.5, fontWeight: 600, color: c.ink45, flex: "none" }}>
                  {unitDone} / {unit.lessons.length}
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {unit.lessons.map((l, i) => {
                  const done = l.status === "completed";
                  const open = l.status === "available";
                  const locked = l.status === "locked";
                  const node = done
                    ? { bg: c.or, line: c.or, fg: "#fff", icon: "check" }
                    : open
                      ? { bg: c.card, line: c.or, fg: c.or, icon: "play_arrow" }
                      : { bg: c.sunk, line: "transparent", fg: c.ink25, icon: "lock" };
                  return (
                    <button
                      key={l.key}
                      type="button"
                      disabled={locked}
                      onClick={() => !locked && setSelected(l)}
                      className={locked ? undefined : "tap-shrink"}
                      style={{
                        textAlign: "left", width: "100%",
                        border: `1px solid ${open ? c.or : c.line2}`,
                        cursor: locked ? "default" : "pointer",
                        fontFamily: font.headline,
                        background: open || done ? c.card : c.card2,
                        borderRadius: 17, padding: 14,
                        display: "flex", alignItems: "center", gap: 13,
                        opacity: locked ? 0.55 : 1,
                      }}
                    >
                      <span style={{ width: 38, height: 38, flex: "none", borderRadius: 9999, background: node.bg, border: `2px solid ${node.line}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span className="mso mso-fill" style={{ fontSize: 18, color: node.fg }}>{node.icon}</span>
                      </span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: 10, fontWeight: 700, letterSpacing: "0.13em", textTransform: "uppercase", color: c.ink45 }}>
                          Lección {i + 1} · {l.wordCount} words
                        </span>
                        <span style={{ display: "block", fontFamily: font.body, fontSize: 18, lineHeight: 1.2, color: c.ink, marginTop: 3 }}>{l.title}</span>
                        <span style={{ display: "block", fontSize: 12, color: c.ink45, marginTop: 2 }}>{l.title_en}</span>
                      </span>
                      <Chip fg={done ? c.gr : c.or} bg={done ? c.grSoft : c.orSoft} style={{ fontSize: 11, fontWeight: 700, padding: "4px 9px" }}>
                        {done && l.best_score !== null ? `${l.best_score}%` : `+${l.xp_reward}`}
                      </Chip>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Detail sheet ── */}
      {selected && (
        <>
          <div className="fm-fade-in" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 55 }} onClick={() => setSelected(null)} />
          <div className="dp-sheet" style={{ position: "fixed", bottom: 0, left: 0, width: "100%", zIndex: 60, display: "flex", justifyContent: "center" }}>
            <div
              style={{
                width: "100%", maxWidth: 460, background: c.card,
                border: `1px solid ${c.line}`, borderBottom: "none",
                borderRadius: "24px 24px 0 0",
                boxShadow: "0 -10px 40px rgba(16,17,20,.16)",
                padding: "18px 20px calc(var(--app-safe-bottom, 0px) + 20px)",
              }}
            >
              <div style={{ width: 40, height: 4, borderRadius: 9999, background: c.ink25, margin: "0 auto 16px" }} />
              <Kicker c={c} color={c.or} style={{ marginBottom: 8 }}>Español · {selected.wordCount} new words</Kicker>
              <div style={{ fontFamily: font.body, fontSize: 28, lineHeight: 1.12, color: c.ink }}>{selected.title}</div>
              <div style={{ fontSize: 13.5, color: c.ink45, marginTop: 4, marginBottom: 14 }}>{selected.title_en}</div>
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 14 }}>
                {selected.words.map((w) => (
                  <Chip key={w} fg={c.ink} bg={c.sunk} style={{ fontFamily: font.body, fontSize: 14, fontWeight: 400 }}>{w}</Chip>
                ))}
                {selected.wordCount > selected.words.length && (
                  <Chip fg={c.ink45} bg={c.sunk}>+{selected.wordCount - selected.words.length} more</Chip>
                )}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Chip fg={c.ink70} bg={c.sunk}>~5 min</Chip>
                <Chip fg={c.or} bg={c.orSoft}>+{selected.xp_reward} XP</Chip>
                {selected.best_score !== null && <Chip fg={c.gr} bg={c.grSoft}>Best {selected.best_score}%</Chip>}
              </div>
              <div style={{ display: "flex", gap: 9, marginTop: 20 }}>
                <button type="button" onClick={() => setSelected(null)} style={{ ...secondaryButton(c), flex: 1 }}>Close</button>
                <Link href={`/spanish/${selected.key}`} style={{ ...primaryButton(c), flex: 2, display: "block", textAlign: "center", textDecoration: "none" }}>
                  {selected.status === "completed" ? "Practise again" : "Start"}
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
    </Screen>
  );
}
