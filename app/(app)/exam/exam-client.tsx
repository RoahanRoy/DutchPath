"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme, getColors, font } from "@/lib/use-theme";
import { useAppStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";
import { EXAM_TINT } from "@/lib/languages";
import { Screen, Segmented, screenTopPad } from "@/components/ui/screen";
import { Icon, type IconName } from "@/components/ui/icon";
import { PathHeader, type PathChip } from "@/components/course/path-chrome";

export type ExamTrack = {
  key: string;
  href: string;
  nl: string;
  en: string;
  pct: number;
  meta: string;
  hidden: boolean;
  /** false where there is no stored progress to measure (KNM) */
  measured: boolean;
};

const SETTLE: { href: string; icon: IconName | "ruling"; title: string }[] = [
  { href: "/settle", icon: "list", title: "Admin checklist" },
  { href: "/settle/30-ruling", icon: "ruling", title: "30% ruling check" },
  { href: "/settle/net-pay", icon: "calculator", title: "Net pay calculator" },
  { href: "/settle/send-money", icon: "swap", title: "Send money to India" },
];

export function ExamClient({
  level,
  tracks,
  ready,
  weakest,
  examDate,
  daysLeft,
  checklist,
  paths,
  streak,
}: {
  level: string;
  tracks: ExamTrack[];
  ready: number;
  weakest: string | null;
  examDate: string | null;
  daysLeft: number | null;
  checklist: { done: number; total: number };
  paths: PathChip[];
  streak: number;
}) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const t = isDark ? EXAM_TINT.dark : EXAM_TINT.light;
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const profile = useAppStore((s) => s.profile);
  const setProfile = useAppStore((s) => s.setProfile);
  const [lvl, setLvl] = useState(level === "B1" ? "B1" : "A2");

  const switchLevel = async (next: "A2" | "B1") => {
    if (next === lvl || !profile) return;
    setLvl(next);
    const { error } = await supabase.from("profiles").update({ current_level: next } as never).eq("id", profile.id);
    if (error) {
      console.error("level update failed", error);
      setLvl(lvl);
      return;
    }
    setProfile({ ...profile, current_level: next });
    router.refresh();
  };

  const dateLabel = examDate
    ? new Date(`${examDate}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <Screen>
      <div style={{ padding: `${screenTopPad} 20px 24px` }}>
        <PathHeader
          c={c}
          isDark={isDark}
          current="exam"
          paths={paths}
          streak={streak}
          trailing={
            <Segmented
              c={c}
              label="Exam level"
              value={lvl as "A2" | "B1"}
              onChange={(v) => void switchLevel(v)}
              options={[{ value: "A2", label: "A2" }, { value: "B1", label: "B1" }]}
            />
          }
        />
        <h1 style={{ margin: "14px 0 0", fontFamily: font.body, fontWeight: 800, fontSize: 34, lineHeight: "40px", letterSpacing: "-0.5px", color: c.ink }}>Exam prep</h1>

        {/* Countdown + readiness */}
        <div style={{ marginTop: 14, padding: 18, borderRadius: 26, background: t.fill, color: "#fff", boxShadow: "inset 0 -4px 0 rgba(0,0,0,.16)" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: font.body, fontWeight: 800, fontSize: 24, lineHeight: "30px" }}>
                {daysLeft === null ? `${lvl} exam prep` : daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} to go` : daysLeft === 0 ? "Exam day!" : "Exam date passed"}
              </div>
              <div style={{ fontSize: 14, lineHeight: "19px", opacity: 0.9 }}>
                {dateLabel ? `${lvl} exam · ${dateLabel}` : <Link href="/profile" style={{ color: "#fff" }}>Set your exam date</Link>}
              </div>
            </div>
            <Link
              href={lvl === "B1" ? "/writing/exams" : "/listening/exams"}
              style={{ height: 40, padding: "0 16px", borderRadius: 20, background: "#fff", color: "#0B6E68", display: "flex", alignItems: "center", fontFamily: font.body, fontWeight: 800, fontSize: 15, textDecoration: "none", boxShadow: "inset 0 -3px 0 rgba(0,0,0,.1)", flex: "none" }}
            >
              Mock exam
            </Link>
          </div>
          <div style={{ marginTop: 14, display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700 }}>
            <span>{ready}% ready</span>
            {weakest && <span style={{ opacity: 0.9 }}>Weakest: {weakest}</span>}
          </div>
          <div style={{ marginTop: 6, height: 8, borderRadius: 4, background: "rgba(255,255,255,.25)" }}>
            <div style={{ width: `${Math.max(2, ready)}%`, height: 8, borderRadius: 4, background: "#fff" }} />
          </div>
        </div>

        {/* Skills */}
        <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
          {tracks.map((tr) => (
            <Link
              key={tr.key}
              href={tr.href}
              className="tap-shrink"
              style={{ minHeight: 100, padding: 12, borderRadius: 20, background: c.card, boxShadow: c.shadowSoft, color: c.ink, textDecoration: "none", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 6 }}
            >
              <span>
                <span lang="nl" style={{ display: "block", fontFamily: font.body, fontWeight: 800, fontSize: 15, lineHeight: "19px" }}>{tr.nl}</span>
                <span style={{ display: "block", fontSize: 12, lineHeight: "16px", color: c.ink45, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{tr.en}</span>
              </span>
              <span>
                <span style={{ display: "block", fontSize: 11.5, fontWeight: 600, lineHeight: "15px", color: tr.measured ? c.ink45 : t.ink, marginBottom: 5 }}>{tr.measured ? tr.meta : "Practice · mocks"}</span>
                <span style={{ display: "block", height: 5, borderRadius: 3, background: c.fill }}>
                  {tr.measured && <span style={{ display: "block", width: `${Math.max(3, tr.pct)}%`, height: 5, borderRadius: 3, background: tr.pct < 45 ? c.or : t.fill }} />}
                </span>
              </span>
            </Link>
          ))}
        </div>

        {/* Settle */}
        <div style={{ margin: "22px 4px 8px", display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0, fontFamily: font.body, fontWeight: 800, fontSize: 20, color: c.ink }}>Settle in NL</h2>
          <span style={{ fontSize: 13, color: c.ink45 }}>Not legal or tax advice</span>
        </div>
        <div style={{ borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, overflow: "hidden" }}>
          {SETTLE.map((s, i) => (
            <Link
              key={s.href}
              href={s.href}
              style={{ minHeight: 52, padding: "0 16px", display: "flex", alignItems: "center", gap: 12, color: c.ink, textDecoration: "none", borderTop: i === 0 ? "none" : `0.5px solid ${c.line}` }}
            >
              <span style={{ width: 30, height: 30, borderRadius: 9, background: t.soft, color: t.ink, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: font.body, fontWeight: 900, fontSize: 11 }}>
                {s.icon === "ruling" ? "30%" : <Icon name={s.icon} size={17} strokeWidth={2.4} />}
              </span>
              <span style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>{s.title}</span>
              {s.href === "/settle" && checklist.total > 0 && (
                <span style={{ fontSize: 14, color: c.ink45 }}>{checklist.done} of {checklist.total}</span>
              )}
              <Icon name="chevronRight" size={14} strokeWidth={2.6} color={c.ink45} />
            </Link>
          ))}
        </div>
      </div>
    </Screen>
  );
}
