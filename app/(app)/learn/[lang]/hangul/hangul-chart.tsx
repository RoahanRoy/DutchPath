"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { LANGUAGES, pathTint } from "@/lib/languages";
import { Screen, screenTopPad } from "@/components/ui/screen";
import { Icon } from "@/components/ui/icon";
import { HANGUL_GROUPS, HANGUL_LETTER_COUNT, compose } from "@/lib/courses/hangul";
import { primeSpeech, speak, voiceStatus, warmVoices, SLOW_RATE } from "@/lib/speech/voice";

export function HangulChart({ met, fresh = [], nextKey }: { met: string[]; fresh?: string[]; nextKey: string | null }) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const def = LANGUAGES.ko;
  const t = pathTint("ko", isDark);
  const [voiceOk, setVoiceOk] = useState(false);
  const metSet = new Set(met);
  const freshSet = new Set(fresh);
  const count = HANGUL_GROUPS.flatMap((g) => g.letters).filter((l) => metSet.has(l.letter)).length;

  useEffect(() => {
    let cancelled = false;
    void warmVoices("ko-KR").then(() => {
      if (!cancelled) setVoiceOk(voiceStatus("ko-KR") === "ok");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const say = (text: string) => {
    primeSpeech();
    void speak(text, { lang: "ko-KR", rate: SLOW_RATE });
  };

  const demo = [
    { l: "ㅎ", r: "h" },
    { l: "ㅏ", r: "a" },
    { l: "ㄴ", r: "n" },
  ];

  return (
    <Screen immersive>
      <div style={{ padding: `${screenTopPad} 20px 0` }}>
        <Link href="/learn/ko" style={{ display: "inline-flex", alignItems: "center", gap: 2, marginLeft: -6, color: c.co, textDecoration: "none", fontSize: 17, height: 44 }}>
          <Icon name="chevronLeft" size={24} strokeWidth={2.6} />
          Korean
        </Link>
        <h1 style={{ margin: "4px 0 0", fontFamily: font.body, fontWeight: 800, fontSize: 34, lineHeight: "40px", letterSpacing: "-0.5px", color: c.ink }}>Hangul</h1>
        <p style={{ margin: "4px 0 0", fontSize: 15, lineHeight: "20px", color: c.ink45 }}>24 basic letters, stacked into syllable blocks.</p>

        <div style={{ marginTop: 16, padding: 18, borderRadius: 24, background: c.card, boxShadow: c.shadowSoft }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2 style={{ margin: 0, fontFamily: font.body, fontWeight: 800, fontSize: 17, color: c.ink }}>Build a syllable</h2>
            {voiceOk && (
              <button type="button" onClick={() => say("한")} style={{ height: 32, padding: "0 12px", borderRadius: 16, border: "none", background: t.soft, color: t.ink, display: "flex", alignItems: "center", gap: 5, fontFamily: font.body, fontWeight: 800, fontSize: 13, cursor: "pointer" }}>
                <Icon name="speaker" size={14} strokeWidth={2.6} />
                Hear it
              </button>
            )}
          </div>
          <div lang="ko" style={{ marginTop: 14, display: "flex", alignItems: "flex-start", justifyContent: "space-between", fontFamily: def.font }}>
            {demo.map((d, i) => (
              <div key={d.l} style={{ display: "contents" }}>
                {i > 0 && <span aria-hidden style={{ marginTop: 20, fontFamily: font.body, fontWeight: 800, fontSize: 20, color: c.ink45 }}>+</span>}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <div style={{ width: 58, height: 64, borderRadius: 16, background: c.card2, boxShadow: `inset 0 -3px 0 ${c.line}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 700, color: c.ink }}>{d.l}</div>
                  <span lang="en" style={{ fontFamily: font.headline, fontWeight: 700, fontSize: 13, color: c.ink45 }}>{d.r}</span>
                </div>
              </div>
            ))}
            <span aria-hidden style={{ marginTop: 20, fontFamily: font.body, fontWeight: 800, fontSize: 20, color: c.ink45 }}>=</span>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <div style={{ width: 64, height: 64, borderRadius: 16, background: t.fill, color: "#fff", boxShadow: "inset 0 -4px 0 rgba(0,0,0,.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34, fontWeight: 800 }}>
                {compose("ㅎ", "ㅏ", "ㄴ")}
              </div>
              <span lang="en" style={{ fontFamily: font.headline, fontWeight: 800, fontSize: 13, color: t.ink }}>han</span>
            </div>
          </div>
          <p style={{ margin: "12px 0 0", fontSize: 13, lineHeight: "18px", color: c.ink45 }}>
            Top left: first consonant. Right: vowel. Bottom: final consonant, called <span lang="ko" style={{ fontFamily: def.font }}>받침</span>.
          </p>
        </div>

        <div style={{ marginTop: 18, display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <span style={{ fontFamily: font.body, fontWeight: 800, fontSize: 15, color: c.ink }}>{count} of {HANGUL_LETTER_COUNT} letters met</span>
          <span style={{ fontSize: 13, color: c.ink45 }}>{fresh.length > 0 ? `${fresh.length} new today` : voiceOk ? "Tap a letter to hear it" : "Letters fill in as you learn"}</span>
        </div>
        <div style={{ marginTop: 8, height: 8, borderRadius: 4, background: c.fill }}>
          <div style={{ width: `${Math.round((count / HANGUL_LETTER_COUNT) * 100)}%`, height: 8, borderRadius: 4, background: t.fill }} />
        </div>

        {HANGUL_GROUPS.map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h2 title={g.note} style={{ margin: "14px 4px 8px", fontFamily: font.headline, fontWeight: 800, fontSize: 13, letterSpacing: "0.4px", textTransform: "uppercase", color: c.ink45 }}>{g.title}</h2>
            <div lang="ko" style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 8 }}>
              {g.letters.map((l) => {
                const on = metSet.has(l.letter);
                const isFresh = freshSet.has(l.letter);
                return (
                  <button
                    key={l.letter}
                    type="button"
                    onClick={() => voiceOk && say(l.sample)}
                    aria-label={`${l.letter}, ${l.roman}${isFresh ? ", new today" : on ? ", met" : ""}`}
                    className="tap-shrink"
                    style={{
                      height: 46, borderRadius: 14, cursor: voiceOk ? "pointer" : "default",
                      border: `2px solid ${isFresh ? t.fill : "transparent"}`,
                      background: isFresh ? c.card : on ? t.soft : c.fill, color: isFresh ? t.ink : on ? t.ink : c.ink45,
                      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 0, minWidth: 0,
                    }}
                  >
                    <span style={{ fontFamily: def.font, fontWeight: 700, fontSize: 20, lineHeight: "22px" }}>{l.letter}</span>
                    <span lang="en" style={{ fontFamily: font.headline, fontWeight: 600, fontSize: 11, lineHeight: "13px", opacity: 0.85 }}>{l.roman}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        {/* Room for the pinned button. */}
        <div style={{ height: "calc(var(--app-safe-bottom, 0px) + 112px)" }} />
      </div>
      {/* Pinned to the bottom, in thumb reach. */}
      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 30, background: c.background }}>
        <div style={{ maxWidth: 460, margin: "0 auto", padding: "12px 20px calc(var(--app-safe-bottom, 0px) + 24px)" }}>
          <Link
            href={fresh.length > 0 || !nextKey ? "/learn/ko/review" : `/learn/ko/${nextKey}`}
            className="tap-shrink"
            style={{ height: 56, borderRadius: 18, background: t.fill, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: font.body, fontWeight: 800, fontSize: 17, textDecoration: "none", boxShadow: "inset 0 -4px 0 rgba(0,0,0,.2)" }}
          >
            {fresh.length > 0 ? (
              <>Practise <span lang="ko" style={{ fontFamily: def.font }}>{joinLetters(fresh.slice(0, 3))}</span> · 4 min</>
            ) : nextKey ? "Continue the course" : "Review your words"}
          </Link>
        </div>
      </div>
    </Screen>
  );
}

function joinLetters(xs: string[]): string {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}
