"use client";

import Link from "next/link";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { EXAM_PATH, LANGUAGES, pathTint, type PathId } from "@/lib/languages";
import { Screen, screenTopPad } from "@/components/ui/screen";
import { Icon, type IconName } from "@/components/ui/icon";
import { PathHeader, type PathChip } from "@/components/course/path-chrome";

export type TrickyWord = { text: string; en: string; level: number };

type Tile = { href: string; icon: IconName; title: string; sub: string };

export function PracticeClient({
  path, paths, streak, due, learned, strength, tricky,
}: {
  path: PathId;
  paths: PathChip[];
  streak: number;
  due: number;
  learned: number;
  strength: { learning: number; reviewing: number; mastered: number } | null;
  tricky: TrickyWord[];
}) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const t = pathTint(path, isDark);
  const isExam = path === EXAM_PATH;
  const def = isExam ? null : LANGUAGES[path];

  const tiles: Tile[] = isExam
    ? [
        { href: "/speaking", icon: "mic", title: "Spreken", sub: "Speaking & accent" },
        { href: "/listening", icon: "headphones", title: "Luisteren", sub: "Exam listening" },
        { href: "/reading", icon: "book", title: "Lezen", sub: "Reading texts" },
        { href: "/writing/phrases", icon: "pen", title: "Schrijven", sub: "Useful phrases" },
      ]
    : [
        { href: `/learn/${path}/drill/speak`, icon: "mic", title: "Speak", sub: "Say it out loud" },
        { href: `/learn/${path}/drill/listen`, icon: "headphones", title: "Listen", sub: "Hear and pick" },
        { href: `/learn/${path}/drill/read`, icon: "book", title: "Read", sub: "Understand sentences" },
        { href: `/learn/${path}/drill/write`, icon: "pen", title: "Write", sub: "Build and spell" },
      ];

  const reviewHref = isExam ? "/vocabulary" : `/learn/${path}/review`;
  const total = strength ? strength.learning + strength.reviewing + strength.mastered : 0;

  return (
    <Screen>
      <div style={{ padding: `${screenTopPad} 20px 24px` }}>
        <PathHeader c={c} isDark={isDark} current={path} paths={paths} streak={streak} />
        <h1 style={{ margin: "14px 0 0", fontFamily: font.body, fontWeight: 800, fontSize: 34, lineHeight: "40px", letterSpacing: "-0.5px", color: c.ink }}>Practice</h1>

        <div style={{ marginTop: 14, padding: "16px 18px", borderRadius: 24, background: c.card, boxShadow: c.shadowSoft }}>
          <div style={{ fontSize: 14, lineHeight: "18px", fontWeight: 600, color: c.ink45 }}>{isExam ? "Dutch vocabulary" : "Words to review"}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 48 }}>
            <div style={{ flex: 1, display: "flex", alignItems: "baseline", gap: 6 }}>
              <span style={{ fontFamily: font.body, fontWeight: 900, fontSize: 42, lineHeight: "48px", color: c.ink }}>{due}</span>
              <span style={{ fontSize: 15, color: c.ink45 }}>due now</span>
            </div>
            <Link
              href={reviewHref}
              style={{ height: 46, padding: "0 20px", borderRadius: 23, background: due > 0 ? t.fill : c.fill, color: due > 0 ? "#fff" : c.ink45, display: "flex", alignItems: "center", fontFamily: font.body, fontWeight: 800, fontSize: 16, textDecoration: "none", boxShadow: due > 0 ? "inset 0 -3px 0 rgba(0,0,0,.2)" : "none" }}
            >
              {due > 0 ? "Review" : "Open"}
            </Link>
          </div>
          {strength && total > 0 && (
            <>
              <div aria-label={`${strength.learning} new, ${strength.reviewing} learning, ${strength.mastered} strong`} style={{ marginTop: 12, display: "flex", gap: 3, height: 10 }}>
                {strength.learning > 0 && <div style={{ flex: strength.learning, borderRadius: 3, background: t.soft }} />}
                {strength.reviewing > 0 && <div style={{ flex: strength.reviewing, borderRadius: 3, background: t.fill, opacity: 0.55 }} />}
                {strength.mastered > 0 && <div style={{ flex: strength.mastered, borderRadius: 3, background: t.fill }} />}
              </div>
              <div style={{ marginTop: 6, display: "flex", gap: 14, fontSize: 12, fontWeight: 600, color: c.ink45 }}>
                <span>{strength.learning} new</span>
                <span>{strength.reviewing} learning</span>
                <span>{strength.mastered} strong</span>
              </div>
            </>
          )}
          {!isExam && learned === 0 && (
            <div style={{ marginTop: 6, fontSize: 13, color: c.ink45 }}>Finish a lesson and its words start coming back here.</div>
          )}
        </div>

        <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          {tiles.map((tile) => (
            <Link
              key={tile.href}
              href={tile.href}
              className="tap-shrink"
              style={{ minHeight: 100, padding: 14, borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, color: c.ink, textDecoration: "none", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}
            >
              <span style={{ width: 36, height: 36, borderRadius: 11, background: t.soft, color: t.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name={tile.icon} size={19} strokeWidth={2.2} />
              </span>
              <span>
                <span lang={isExam ? "nl" : undefined} style={{ display: "block", fontFamily: font.body, fontWeight: 800, fontSize: 16, lineHeight: "20px" }}>{tile.title}</span>
                <span style={{ display: "block", fontSize: 12, lineHeight: "16px", color: c.ink45 }}>{tile.sub}</span>
              </span>
            </Link>
          ))}
        </div>

        {def && tricky.length > 0 && (
          <>
            <h2 style={{ margin: "22px 4px 8px", fontFamily: font.body, fontWeight: 800, fontSize: 20, color: c.ink }}>Tricky words</h2>
            <div style={{ borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, overflow: "hidden" }}>
              {tricky.map((w, i) => (
                <div key={w.text} style={{ minHeight: 54, padding: "0 16px", display: "flex", alignItems: "center", gap: 12, borderTop: i === 0 ? "none" : `0.5px solid ${c.line}` }}>
                  <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                    <span lang={def.htmlLang} style={{ fontFamily: def.font, fontWeight: 700, fontSize: 18, color: c.ink }}>{w.text}</span>
                    <span style={{ fontSize: 14, color: c.ink45 }}>{w.en}</span>
                  </div>
                  <div role="img" aria-label={`Strength ${w.level} of 3`} style={{ display: "flex", gap: 3, alignItems: "flex-end" }}>
                    {[8, 12, 16].map((h, k) => (
                      <div key={h} style={{ width: 5, height: h, borderRadius: 2, background: k < w.level ? t.fill : c.sunk }} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {path === "nl" && (
          <Link
            href="/speaking"
            style={{ marginTop: 14, minHeight: 56, padding: "0 16px", borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, display: "flex", alignItems: "center", gap: 12, color: c.ink, textDecoration: "none" }}
          >
            <span style={{ width: 30, height: 30, borderRadius: 9, background: t.soft, color: t.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name="mic" size={17} strokeWidth={2.4} />
            </span>
            <span style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>Accent coach: Dutch sounds</span>
            <Icon name="chevronRight" size={14} strokeWidth={2.6} color={c.ink45} />
          </Link>
        )}
      </div>
    </Screen>
  );
}
