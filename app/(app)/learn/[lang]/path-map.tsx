"use client";

import { useState } from "react";
import Link from "next/link";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { LANGUAGES, pathTint, type LangCode } from "@/lib/languages";
import { Screen, screenTopPad } from "@/components/ui/screen";
import { Icon } from "@/components/ui/icon";
import { PathHeader, type PathChip } from "@/components/course/path-chrome";
import { rich } from "@/components/course/exercise-session";

export type MapLesson = {
  key: string;
  title: string;
  title_en: string;
  position: number;
  hasSpeaking: boolean;
  status: "locked" | "available" | "completed";
};

export type MapUnit = {
  n: number;
  title: string;
  title_en: string;
  goal: string | null;
  tips: { title: string; tip: string }[];
  lessons: MapLesson[];
};

/** The zig-zag: horizontal offsets (px from centre) repeating down the path. */
const OFFSETS = [0, -62, -84, -62, 0, 62, 84, 62];
const STEP = 92;

export function PathMap({
  lang,
  units,
  paths,
  streak,
  dueCount,
  learnedCount,
}: {
  lang: LangCode;
  units: MapUnit[];
  paths: PathChip[];
  streak: number;
  dueCount: number;
  learnedCount: number;
}) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const t = pathTint(lang, isDark);
  const def = LANGUAGES[lang];
  const [openGuide, setOpenGuide] = useState<number | null>(null);

  const all = units.flatMap((u) => u.lessons);
  const current = all.find((l) => l.status === "available") ?? null;

  return (
    <Screen>
      <div style={{ padding: `${screenTopPad} 20px 0` }}>
        <PathHeader
          c={c}
          isDark={isDark}
          current={lang}
          paths={paths}
          streak={streak}
          trailing={
            lang === "ko" ? (
              <Link
                href="/learn/ko/hangul"
                aria-label="Hangul chart"
                style={{
                  height: 40, padding: "0 14px", borderRadius: 20, background: c.card, boxShadow: c.shadowSoft, color: c.ink,
                  display: "flex", alignItems: "center", gap: 6, textDecoration: "none", fontFamily: def.font, fontWeight: 800, fontSize: 15,
                }}
              >
                ㄱㅏ
              </Link>
            ) : undefined
          }
        />

        {learnedCount > 0 && (
          <Link
            href={`/learn/${lang}/review`}
            style={{
              marginTop: 14, padding: "12px 14px 12px 16px", borderRadius: 22, background: c.card, boxShadow: c.shadowSoft,
              display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: c.ink,
            }}
          >
            <span style={{ width: 36, height: 36, borderRadius: 11, background: t.soft, color: t.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name="sparkle" size={19} strokeWidth={2.2} />
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 16, fontWeight: 600 }}>
                {dueCount > 0 ? `${dueCount} word${dueCount === 1 ? "" : "s"} to review` : "All caught up"}
              </span>
              <span style={{ display: "block", fontSize: 13, color: c.ink45 }}>{learnedCount} words learned</span>
            </span>
            <Icon name="chevronRight" size={14} strokeWidth={2.6} color={c.ink45} />
          </Link>
        )}
      </div>

      {units.map((u) => {
        const done = u.lessons.filter((l) => l.status === "completed").length;
        const unitLocked = u.lessons.every((l) => l.status === "locked");
        const height = u.lessons.length * STEP + 24;
        return (
          <section key={u.n} aria-label={`Unit ${u.n}, ${u.title_en}`} style={{ marginTop: 22 }}>
            <div style={{ padding: "0 20px" }}>
              <div
                style={{
                  padding: "16px 16px 16px 20px", borderRadius: 24, display: "flex", alignItems: "center", gap: 12,
                  background: unitLocked ? c.card : t.fill, color: unitLocked ? c.ink : "#fff",
                  boxShadow: unitLocked ? c.shadowSoft : "inset 0 -4px 0 rgba(0,0,0,.16)",
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", opacity: 0.88 }}>
                    Unit {u.n} · {done} of {u.lessons.length} done
                  </div>
                  <div style={{ marginTop: 2, fontFamily: font.body, fontWeight: 800, fontSize: 23, lineHeight: "28px" }}>{u.title_en}</div>
                  <div lang={def.htmlLang} style={{ fontSize: 14, lineHeight: "19px", opacity: 0.88, fontFamily: def.font }}>
                    {u.title}
                    {u.goal ? <span style={{ fontFamily: font.headline }}> · {u.goal}</span> : null}
                  </div>
                </div>
                {u.tips.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOpenGuide(openGuide === u.n ? null : u.n)}
                    aria-expanded={openGuide === u.n}
                    aria-label={`Unit ${u.n} guidebook`}
                    style={{
                      width: 48, height: 48, flex: "none", borderRadius: 16, border: "none", cursor: "pointer",
                      background: unitLocked ? c.fill : "rgba(255,255,255,.2)", color: "inherit",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    <Icon name="guide" size={22} strokeWidth={2.2} />
                  </button>
                )}
              </div>

              {openGuide === u.n && (
                <div className="fm-fade-up" style={{ marginTop: 10, padding: "6px 16px", borderRadius: 22, background: c.card, boxShadow: c.shadowSoft }}>
                  {u.tips.map((tp, i) => (
                    <div key={tp.title} style={{ padding: "12px 0", borderTop: i === 0 ? "none" : `0.5px solid ${c.line}` }}>
                      <div style={{ fontFamily: font.body, fontWeight: 800, fontSize: 15, marginBottom: 4, color: c.ink }}>{tp.title}</div>
                      <div style={{ fontSize: 14, lineHeight: 1.55, color: c.ink70 }}>{rich(tp.tip)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <ol aria-label="Lessons" style={{ position: "relative", height, listStyle: "none", margin: 0, padding: 0 }}>
              {u.lessons.map((l, i) => {
                const off = OFFSETS[i % OFFSETS.length];
                const isCurrent = current?.key === l.key;
                const size = isCurrent ? 80 : 72;
                const top = 24 + i * STEP;
                const nodeStyle = {
                  position: "absolute" as const,
                  top: isCurrent ? top - 4 : top,
                  left: `calc(50% + ${off}px - ${size / 2}px)`,
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: l.status === "locked" ? c.sunk : t.fill,
                  boxShadow: `0 6px 0 ${l.status === "locked" ? (isDark ? "#1A1A1C" : "#C7C7CC") : t.deep}${isCurrent ? `, 0 0 0 10px ${t.soft}` : ""}`,
                  color: l.status === "locked" ? c.ink45 : "#fff",
                  textDecoration: "none",
                };
                const label = `Lesson ${l.position}, ${l.title_en}, ${l.status === "completed" ? "done" : l.status === "locked" ? "locked" : "start"}`;
                const icon =
                  l.status === "completed" ? <Icon name="check" size={32} strokeWidth={3.2} /> :
                  l.status === "locked" ? <Icon name="lock" size={26} strokeWidth={2.2} /> :
                  <Icon name="starFill" size={36} />;
                return (
                  <li key={l.key}>
                    {l.status === "locked" ? (
                      <span role="img" aria-label={label} style={nodeStyle}>{icon}</span>
                    ) : (
                      <Link href={`/learn/${lang}/${l.key}`} aria-label={label} className="tap-shrink" style={nodeStyle}>
                        {icon}
                      </Link>
                    )}
                    {isCurrent && (
                      <div
                        className="fm-fade-in"
                        style={{
                          // Beside the node, on the side with room: narrower when the node sits mid-screen.
                          position: "absolute", top: top + 4, width: off === 0 ? 128 : 176, padding: "12px 14px", borderRadius: 18,
                          background: c.card, boxShadow: isDark ? "0 12px 32px rgba(0,0,0,.5)" : "0 2px 6px rgba(0,0,0,.06), 0 12px 32px rgba(0,0,0,.1)",
                          ...(off <= 0
                            ? { left: `calc(50% + ${off}px + ${size / 2 + 18}px)` }
                            : { right: `calc(50% - ${off}px + ${size / 2 + 18}px)` }),
                        }}
                      >
                        <div lang={def.htmlLang} style={{ fontFamily: def.font, fontWeight: 800, fontSize: 16, lineHeight: "21px", color: c.ink }}>{l.title}</div>
                        <div style={{ fontSize: 13, lineHeight: "18px", color: c.ink45 }}>{l.title_en} · ~6 min</div>
                        <Link
                          href={`/learn/${lang}/${l.key}`}
                          style={{
                            marginTop: 10, height: 38, borderRadius: 19, background: t.fill, color: "#fff", display: "flex",
                            alignItems: "center", justifyContent: "center", fontFamily: font.body, fontWeight: 800, fontSize: 15,
                            textDecoration: "none", boxShadow: "inset 0 -3px 0 rgba(0,0,0,.18)",
                          }}
                        >
                          {l.position === 1 && u.n === 1 ? "Start" : "Start lesson"}
                        </Link>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}

      {!current && (
        <div style={{ margin: "8px 20px 24px", padding: 18, borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, textAlign: "center" }}>
          <div style={{ fontFamily: font.body, fontWeight: 800, fontSize: 18, color: c.ink }}>Every lesson done</div>
          <div style={{ fontSize: 14, color: c.ink45, marginTop: 4 }}>New units are on the way. Keep your words fresh with reviews.</div>
        </div>
      )}
      <div style={{ height: 24 }} />
    </Screen>
  );
}
