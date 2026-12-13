"use client";

import { useEffect } from "react";
import Link from "next/link";
import { primeSpeech, speak, warmVoices, type SpeechLang } from "@/lib/speech/voice";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { EXAM_PATH, LANGUAGES, pathTint, type PathId } from "@/lib/languages";
import { Screen, screenTopPad } from "@/components/ui/screen";
import { Icon, type IconName } from "@/components/ui/icon";
import { PathHeader, type PathChip } from "@/components/course/path-chrome";

export type UpNext = {
  href: string;
  kicker: string;
  title: string;
  /** the lesson's title in the target language */
  native: string | null;
  sample: { text: string; en: string } | null;
  meta: string;
  cta: string;
};

export type PlanRow = {
  href: string;
  icon: IconName;
  title: string;
  sub: string;
  done: boolean;
  /** set when the row belongs to another path (tinted with its colour) */
  path?: PathId;
};

export function TodayClient({
  active, paths, streak, initial, dateLabel, goal, minutes, week, upNext, plan,
}: {
  active: PathId;
  paths: PathChip[];
  streak: number;
  initial: string;
  dateLabel: string;
  goal: number;
  minutes: number;
  week: { label: string; done: boolean; today: boolean; future: boolean }[];
  upNext: UpNext | null;
  plan: PlanRow[];
}) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const t = pathTint(active, isDark);
  const lang = active === EXAM_PATH ? null : LANGUAGES[active];
  const speech = lang?.speech as SpeechLang | undefined;
  // Loads the course's pre-rendered clips so the sample's speaker works first tap.
  useEffect(() => {
    if (speech) void warmVoices(speech);
  }, [speech]);
  const shown = Math.min(minutes, goal);
  const left = Math.max(0, goal - minutes);
  const R = 27;
  const C = 2 * Math.PI * R;

  return (
    <Screen>
      <div style={{ padding: `${screenTopPad} 20px 24px` }}>
        <PathHeader
          c={c}
          isDark={isDark}
          current={active}
          paths={paths}
          streak={streak}
          trailing={
            <Link href="/profile" aria-label="You" style={{ width: 40, height: 40, borderRadius: 20, background: c.coSoft, color: c.co, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: font.body, fontWeight: 800, fontSize: 16, textDecoration: "none" }}>
              {initial}
            </Link>
          }
        />

        <h1 style={{ margin: "14px 0 0", fontFamily: font.body, fontWeight: 800, fontSize: 34, lineHeight: "40px", letterSpacing: "-0.5px", color: c.ink }}>Today</h1>
        <p style={{ margin: "2px 0 0", fontSize: 15, lineHeight: "20px", color: c.ink45 }}>{dateLabel}</p>

        {/* Daily goal */}
        <div style={{ marginTop: 14, padding: "14px 16px", borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ position: "relative", width: 64, height: 64, flex: "none" }}>
            <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
              <circle cx="32" cy="32" r={R} fill="none" stroke={c.fill} strokeWidth="8" />
              <circle cx="32" cy="32" r={R} fill="none" stroke={c.coFill} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(shown / goal) * C} ${C}`} transform="rotate(-90 32 32)" />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontFamily: font.body, fontWeight: 900, fontSize: 19, lineHeight: "20px", color: c.ink }}>{minutes}</span>
              <span style={{ fontSize: 10, fontWeight: 600, color: c.ink45 }}>min</span>
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: font.body, fontWeight: 800, fontSize: 17, lineHeight: "22px", color: c.ink }}>
              {left === 0 ? "Daily goal reached" : `${minutes} of ${goal} min`}
            </div>
            <div style={{ fontSize: 13, lineHeight: "18px", color: c.ink45 }}>
              {left === 0 ? "Anything more is a bonus." : `${left} more minute${left === 1 ? "" : "s"} keeps your streak`}
            </div>
            <div role="list" aria-label="This week" style={{ display: "flex", gap: 6, marginTop: 8 }}>
              {week.map((d, i) => (
                <div
                  key={i}
                  role="listitem"
                  aria-label={`${d.label}${d.done ? ", practised" : ""}${d.today ? ", today" : ""}`}
                  style={{
                    width: 26, height: 26, borderRadius: 13, boxSizing: "border-box",
                    background: d.done ? c.flame : d.today ? "transparent" : c.fill,
                    border: d.today && !d.done ? `2.5px solid ${c.coFill}` : "none",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontFamily: font.body, fontWeight: 800, fontSize: 11, color: d.done ? "#fff" : d.today ? c.co : c.ink45,
                  }}
                >
                  {d.done ? <Icon name="check" size={13} strokeWidth={3.5} /> : d.label}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Up next */}
        {upNext && (
          <div style={{ marginTop: 14, padding: "18px 18px 16px", borderRadius: 26, background: t.fill, color: "#fff" }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", opacity: 0.88 }}>{upNext.kicker}</div>
            <div style={{ marginTop: 4, fontFamily: font.body, fontWeight: 800, fontSize: 26, lineHeight: "32px", letterSpacing: "-0.3px" }}>{upNext.title}</div>
            {upNext.sample && lang && (
              <div style={{ marginTop: 12, padding: "12px 12px 12px 14px", borderRadius: 16, background: "rgba(255,255,255,.16)", display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div lang={lang.htmlLang} style={{ fontFamily: lang.font, fontWeight: 700, fontSize: 20, lineHeight: "26px" }}>{upNext.sample.text}</div>
                  <div style={{ fontSize: 13, lineHeight: "18px", opacity: 0.88 }}>{upNext.sample.en}</div>
                </div>
                <button
                  type="button"
                  aria-label="Hear it"
                  className="tap-shrink"
                  onClick={() => {
                    primeSpeech();
                    void speak(upNext.sample!.text, { lang: lang.speech as SpeechLang });
                  }}
                  style={{ width: 40, height: 40, flex: "none", borderRadius: 20, border: "none", background: "rgba(255,255,255,.22)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}
                >
                  <Icon name="speaker" size={18} />
                </button>
              </div>
            )}
            <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ flex: 1, fontSize: 13, lineHeight: "18px", opacity: 0.88 }}>{upNext.meta}</div>
              <Link
                href={upNext.href}
                className="tap-shrink"
                style={{ height: 46, padding: "0 24px", borderRadius: 23, background: "#fff", color: isDark ? t.deep : t.ink, display: "flex", alignItems: "center", fontFamily: font.body, fontWeight: 800, fontSize: 17, textDecoration: "none", boxShadow: "inset 0 -3px 0 rgba(0,0,0,.12)" }}
              >
                {upNext.cta}
              </Link>
            </div>
          </div>
        )}
        {!upNext && lang && (
          <div style={{ marginTop: 14, padding: 18, borderRadius: 26, background: c.card, boxShadow: c.shadowSoft }}>
            <div style={{ fontFamily: font.body, fontWeight: 800, fontSize: 20, color: c.ink }}>{lang.name} course complete</div>
            <div style={{ fontSize: 14, color: c.ink45, marginTop: 4 }}>New units are coming. Keep your words fresh in Practice.</div>
          </div>
        )}

        {/* Plan */}
        {plan.length > 0 && (
          <>
            <div style={{ margin: "22px 4px 8px", display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
              <h2 style={{ margin: 0, fontFamily: font.body, fontWeight: 800, fontSize: 20, color: c.ink }}>Rest of today</h2>
              <span style={{ fontSize: 13, color: c.ink45 }}>
                {plan.filter((p) => p.done).length} of {plan.length} done
              </span>
            </div>
            <div style={{ borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, overflow: "hidden" }}>
              {plan.map((row, i) => {
                const rt = row.path ? pathTint(row.path, isDark) : t;
                return (
                  <Link
                    key={row.href + i}
                    href={row.href}
                    style={{ minHeight: 56, padding: "8px 16px", display: "flex", alignItems: "center", gap: 12, color: c.ink, textDecoration: "none", borderTop: i === 0 ? "none" : `0.5px solid ${c.line}` }}
                  >
                    <span style={{ width: 32, height: 32, borderRadius: 10, background: row.done ? c.grSoft : rt.soft, color: row.done ? c.gr : rt.ink, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                      <Icon name={row.done ? "check" : row.icon} size={18} strokeWidth={row.done ? 3 : 2.2} />
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: 16, fontWeight: 600 }}>{row.title}</span>
                      <span style={{ display: "block", fontSize: 13, color: c.ink45 }}>{row.sub}</span>
                    </span>
                    {!row.done && <Icon name="chevronRight" size={14} strokeWidth={2.6} color={c.ink45} />}
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </Screen>
  );
}
