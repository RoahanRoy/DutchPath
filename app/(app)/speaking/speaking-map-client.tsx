"use client";

import { useState } from "react";
import Link from "next/link";
import type { SpeakingTaskKind, UserSpeakingProgress } from "@/lib/supabase/types";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { Screen, GlassHeader, Kicker, Card, Chip, primaryButton, tones } from "@/components/ui/screen";

/**
 * Speaking map — unit-grouped like the other track maps. Availability is
 * computed positionally upstream; this only renders it.
 */

export type SpeakingTaskSummary = {
  id: number;
  unit: number;
  position: number;
  kind: SpeakingTaskKind;
  cefr: string;
  title: string;
  title_en: string;
  situation_en: string | null;
  xp_reward: number;
  estimated_minutes: number;
  item_count: number;
  status: UserSpeakingProgress["status"];
  best_score: number | null;
};

export type TrickySound = {
  sound: string;
  label: string;
  avg: number;
  drillTaskId: number | null;
};

const UNIT_TITLES: Record<number, { nl: string; en: string }> = {
  1: { nl: "Klinkers", en: "Vowels" },
  2: { nl: "Lastige klanken", en: "Tricky sounds" },
  3: { nl: "Groeten & smalltalk", en: "Greetings & small talk" },
  4: { nl: "Winkel & café", en: "Shops & cafés" },
  5: { nl: "Onderweg & afspraken", en: "Getting around & appointments" },
  6: { nl: "Thuis & werk", en: "Home & work" },
};

export const KIND_LABELS: Record<SpeakingTaskKind, string> = {
  sound: "Sound drill",
  phrases: "Phrases",
  roleplay: "Role-play",
};

export const KIND_ICONS: Record<SpeakingTaskKind, string> = {
  sound: "graphic_eq",
  phrases: "chat_bubble",
  roleplay: "forum",
};

const KIND_TONE: Record<SpeakingTaskKind, "co" | "or" | "gr"> = {
  sound: "co",
  phrases: "or",
  roleplay: "gr",
};

export function SpeakingMapClient({
  tasks,
  tricky,
  scoringEnabled,
}: {
  tasks: SpeakingTaskSummary[];
  tricky: TrickySound[];
  scoringEnabled: boolean;
}) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const T = tones(c);
  const [selected, setSelected] = useState<SpeakingTaskSummary | null>(null);

  const units = Array.from(new Set(tasks.map((t) => t.unit))).sort((a, b) => a - b);
  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const current = tasks.find((t) => t.status === "available" || t.status === "in_progress") ?? null;

  return (
    <Screen>
      <GlassHeader
        c={c}
        back="/learn"
        title={`Spreken · ${tasks.length} exercises`}
        trailing={
          <span style={{ fontSize: 11.5, fontWeight: 600, color: c.ink45, flex: "none" }}>
            {completedCount} done
          </span>
        }
      />

      <div style={{ padding: "18px 20px 10px", display: "flex", flexDirection: "column", gap: 14 }}>
        {/* ── Intro ── */}
        <div style={{ background: c.coSoft, borderRadius: 20, padding: 18 }}>
          <Kicker c={c} color={c.coInk} style={{ marginBottom: 8 }}>Everyday Dutch</Kicker>
          <div style={{ fontFamily: font.body, fontSize: 24, lineHeight: 1.15, color: c.ink }}>
            Speak like you live here.
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.5, color: c.ink70, marginTop: 8 }}>
            Train the sounds English doesn&apos;t have, then use them at the bakery, the GP and the coffee machine.
            {scoringEnabled
              ? " Every phrase gets a pronunciation score, word by word."
              : " Record yourself and compare with a native speaker."}
          </div>
          {current && (
            <Link
              href={`/speaking/${current.id}`}
              style={{ ...primaryButton(c, { compact: true }), display: "block", textAlign: "center", textDecoration: "none", marginTop: 14 }}
            >
              {completedCount === 0 ? "Start speaking" : `Continue · ${current.title}`}
            </Link>
          )}
        </div>

        {/* ── Tricky sounds ── */}
        {tricky.length > 0 && (
          <Card c={c} style={{ padding: 16 }}>
            <Kicker c={c} style={{ marginBottom: 10 }}>Your tricky sounds</Kicker>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {tricky.map((t) => {
                const tone = t.avg >= 60 ? T.or : T.rd;
                const row = (
                  <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ fontFamily: font.body, fontSize: 22, color: tone.fg, minWidth: 64 }}>{t.label}</span>
                    <span style={{ flex: 1, height: 6, borderRadius: 9999, background: c.sunk, overflow: "hidden" }}>
                      <span style={{ display: "block", height: "100%", width: `${t.avg}%`, background: tone.fg }} />
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: c.ink70, minWidth: 26, textAlign: "right" }}>{t.avg}</span>
                    {t.drillTaskId && <span className="mso" style={{ fontSize: 18, color: c.ink25 }}>chevron_right</span>}
                  </span>
                );
                return t.drillTaskId ? (
                  <Link key={t.sound} href={`/speaking/${t.drillTaskId}`} style={{ textDecoration: "none" }} className="tap-shrink">
                    {row}
                  </Link>
                ) : (
                  <div key={t.sound}>{row}</div>
                );
              })}
            </div>
          </Card>
        )}

        {tasks.length === 0 && (
          <Card c={c} style={{ padding: 18, textAlign: "center", color: c.ink70, fontSize: 14 }}>
            Speaking exercises are on their way.
          </Card>
        )}

        {/* ── Units ── */}
        {units.map((unit) => {
          const unitTasks = tasks.filter((t) => t.unit === unit);
          const unitDone = unitTasks.filter((t) => t.status === "completed").length;
          const heading = UNIT_TITLES[unit];
          return (
            <div key={unit} style={{ marginTop: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: c.ink45 }}>
                  Unit {unit} · {heading ? `${heading.nl} · ${heading.en}` : "Oefeningen"}
                </span>
                <span style={{ flex: 1, height: 1, background: c.line }} />
                <span style={{ fontSize: 10.5, fontWeight: 600, color: c.ink45, flex: "none" }}>
                  {unitDone} / {unitTasks.length}
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {unitTasks.map((task) => {
                  const done = task.status === "completed";
                  const open = task.status === "available" || task.status === "in_progress";
                  const locked = task.status === "locked";
                  const tone = T[KIND_TONE[task.kind]];
                  const node = done
                    ? { bg: c.co, line: c.co, fg: "#fff", icon: "check" }
                    : open
                      ? { bg: c.card, line: c.co, fg: c.co, icon: KIND_ICONS[task.kind] }
                      : { bg: c.sunk, line: "transparent", fg: c.ink25, icon: "lock" };

                  return (
                    <button
                      key={task.id}
                      type="button"
                      disabled={locked}
                      onClick={() => !locked && setSelected(task)}
                      className={locked ? undefined : "tap-shrink"}
                      style={{
                        textAlign: "left", width: "100%",
                        border: `1px solid ${open ? c.co : c.line2}`,
                        cursor: locked ? "default" : "pointer",
                        fontFamily: font.headline,
                        background: open || done ? c.card : c.card2,
                        borderRadius: 17, padding: 14,
                        display: "flex", alignItems: "center", gap: 13,
                        opacity: locked ? 0.55 : 1,
                      }}
                    >
                      <span
                        style={{
                          width: 38, height: 38, flex: "none", borderRadius: 9999,
                          background: node.bg, border: `2px solid ${node.line}`,
                          display: "flex", alignItems: "center", justifyContent: "center",
                        }}
                      >
                        <span className="mso mso-fill" style={{ fontSize: 18, color: node.fg }}>{node.icon}</span>
                      </span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: 10, fontWeight: 700, letterSpacing: "0.13em", textTransform: "uppercase", color: c.ink45 }}>
                          {KIND_LABELS[task.kind]} · {task.cefr}
                        </span>
                        <span style={{ display: "block", fontFamily: font.body, fontSize: 18, lineHeight: 1.2, color: c.ink, marginTop: 3 }}>
                          {task.title}
                        </span>
                        <span style={{ display: "block", fontSize: 12, color: c.ink45, marginTop: 2 }}>{task.title_en}</span>
                      </span>
                      <Chip
                        fg={done ? c.gr : tone.fg}
                        bg={done ? c.grSoft : tone.bg}
                        style={{ fontSize: 11, fontWeight: 700, padding: "4px 9px" }}
                      >
                        {done && task.best_score !== null ? `${task.best_score}` : `+${task.xp_reward}`}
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
          <div
            className="fm-fade-in"
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 55 }}
            onClick={() => setSelected(null)}
          />
          <div
            className="dp-sheet"
            style={{ position: "fixed", bottom: 0, left: 0, width: "100%", zIndex: 60, display: "flex", justifyContent: "center" }}
          >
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
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: c.co }}>
                  {KIND_LABELS[selected.kind]}
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: c.ink45 }}>
                  · Unit {selected.unit} · {selected.cefr}
                </span>
              </div>
              <div style={{ fontFamily: font.body, fontSize: 28, lineHeight: 1.12, color: c.ink }}>
                {selected.title}
              </div>
              <div style={{ fontSize: 13.5, color: c.ink45, marginTop: 4, marginBottom: 14 }}>{selected.title_en}</div>

              {selected.situation_en && (
                <Card c={c} tone="sunken" style={{ borderLeft: `3px solid ${c.co}`, borderRadius: 16, padding: 16, marginBottom: 14 }}>
                  <Kicker c={c} color={c.coInk} style={{ marginBottom: 8 }}>Situation</Kicker>
                  <div style={{ fontFamily: font.body, fontSize: 16, lineHeight: 1.5, color: c.ink }}>
                    {selected.situation_en}
                  </div>
                </Card>
              )}

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Chip fg={c.ink70} bg={c.sunk}>~{selected.estimated_minutes} min</Chip>
                <Chip fg={c.or} bg={c.orSoft}>+{selected.xp_reward} XP</Chip>
                <Chip fg={c.ink70} bg={c.sunk}>
                  {selected.item_count} {selected.kind === "roleplay" ? "lines to say" : "to practise"}
                </Chip>
                {selected.best_score !== null && (
                  <Chip fg={c.gr} bg={c.grSoft}>Best {selected.best_score}</Chip>
                )}
              </div>

              <Link
                href={`/speaking/${selected.id}`}
                style={{ ...primaryButton(c), display: "block", textAlign: "center", textDecoration: "none", marginTop: 20 }}
              >
                {selected.status === "completed" ? "Practise again" : "Start"}
              </Link>
            </div>
          </div>
        </>
      )}
    </Screen>
  );
}
