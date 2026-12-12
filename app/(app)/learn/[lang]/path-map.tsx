"use client";

import { useEffect, useRef, useState } from "react";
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
}: {
  lang: LangCode;
  units: MapUnit[];
  paths: PathChip[];
  streak: number;
}) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const t = pathTint(lang, isDark);
  const def = LANGUAGES[lang];
  const [openGuide, setOpenGuide] = useState<number | null>(null);

  const all = units.flatMap((u) => u.lessons);
  const current = all.find((l) => l.status === "available") ?? null;
  const currentRef = useRef<HTMLDivElement | null>(null);

  // Open the path where you left off.
  useEffect(() => {
    const el = currentRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 140) window.scrollTo({ top: window.scrollY + r.top - window.innerHeight * 0.4, behavior: "instant" });
  }, []);

  return (
    <Screen>
      <div style={{ padding: `${screenTopPad} 20px 0` }}>
        <PathHeader
          c={c}
          isDark={isDark}
          current={lang}
          paths={paths}
          streak={streak}
          before={
            lang === "ko" ? (
              <Link
                href="/learn/ko/hangul"
                aria-label="Hangul chart"
                className="tap-shrink"
                style={{
                  height: 40, padding: "0 14px", borderRadius: 20, background: c.card, boxShadow: c.shadowSoft, color: c.ink,
                  display: "flex", alignItems: "center", gap: 6, textDecoration: "none", fontFamily: font.body, fontWeight: 800, fontSize: 15,
                }}
              >
                <span lang="ko" style={{ fontFamily: def.font }}>ㄱㅏ</span> Chart
              </Link>
            ) : undefined
          }
        />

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

            {current && u.lessons.some((l) => l.key === current.key) && (
              <div style={{ padding: "12px 20px 0", display: "flex", justifyContent: "center" }}>
                <Link
                  href={`/learn/${lang}/test/${u.n}`}
                  className="tap-shrink"
                  style={{ height: 36, padding: "0 14px", borderRadius: 18, background: t.soft, color: t.ink, display: "inline-flex", alignItems: "center", gap: 6, fontFamily: font.body, fontWeight: 800, fontSize: 14, textDecoration: "none" }}
                >
                  <Icon name="bolt" size={15} />
                  Too easy? Test out
                </Link>
              </div>
            )}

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
                  l.status === "locked" ? <Icon name={i === u.lessons.length - 1 ? "flag" : l.hasSpeaking ? "mic" : "book"} size={28} strokeWidth={2.2} /> :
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
                        ref={currentRef}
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
                        <span
                          aria-hidden
                          style={{
                            position: "absolute", top: 24, width: 14, height: 14, background: c.card, transform: "rotate(45deg)", borderRadius: 2,
                            ...(off <= 0 ? { left: -6 } : { right: -6 }),
                          }}
                        />
                        <div style={{ position: "relative", fontFamily: font.body, fontWeight: 800, fontSize: 16, lineHeight: "21px", color: c.ink }}>{l.title_en}</div>
                        <div style={{ position: "relative", fontSize: 13, lineHeight: "18px", color: c.ink45 }}>Lesson {l.position} of {u.lessons.length} · 6 min</div>
                        <Link
                          href={`/learn/${lang}/${l.key}`}
                          style={{
                            position: "relative", marginTop: 10, height: 38, borderRadius: 19, background: t.fill, color: "#fff", display: "flex",
                            alignItems: "center", justifyContent: "center", fontFamily: font.body, fontWeight: 800, fontSize: 15,
                            textDecoration: "none", boxShadow: "inset 0 -3px 0 rgba(0,0,0,.18)",
                          }}
                        >
                          Start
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
