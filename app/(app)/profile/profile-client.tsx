"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Profile, DailyActivity } from "@/lib/supabase/types";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import { getInitials, getDaysUntilExam } from "@/lib/utils";
import { useTheme, useThemeMode, getColors, font } from "@/lib/use-theme";
import { useSoundsOn } from "@/lib/sfx";
import { Screen, ProgressBar, screenTopPad } from "@/components/ui/screen";
import Link from "next/link";
import { PathBadge, type PathChip } from "@/components/course/path-chrome";
import { pathHref, pathName } from "@/lib/languages";
import { Icon } from "@/components/ui/icon";

/**
 * Profile — the "You" tab.
 *
 * Also the only place the level switcher, the exam dates, the theme toggle and
 * sign-out live, which is why the desktop TopNav can be hidden on mobile
 * without losing anything.
 */

interface AchievementWithStatus {
  id: number;
  key: string;
  title: string;
  description: string;
  icon: string;
  xp_reward: number;
  unlocked: boolean;
}

interface Props {
  profile: Profile | null;
  activity: DailyActivity[];
  achievements: AchievementWithStatus[];
  userId: string;
  avgScore: number;
  completedCount: number;
  writingAvgScore: number;
  writingCompletedCount: number;
  listeningAvgScore: number;
  listeningCompletedCount: number;
  lessonsCompletedByLevel: Record<string, number>;
  lessonTotalsByLevel: Record<string, number>;
  /** the learner's paths (languages and/or the exam), from lib/paths.ts */
  paths: PathChip[];
  wordsKnown: number;
}

const ACHIEVEMENT_TITLES: Record<string, string> = {
  eerste_stap: "First Step",
  woordenschat_beginner: "Vocab Beginner",
  lezer: "Reader",
  week_1_kampioen: "Week 1 Champion",
  consistent: "Consistent",
  halverwege: "Halfway",
  woordenboek: "Dictionary",
  maand_van_staal: "Month of Steel",
  examenklaar: "Exam Ready",
  perfectionist: "Perfectionist",
  vroege_vogel: "Early Bird",
  avondleerder: "Night Learner",
  snelle_lezer: "Fast Reader",
  geen_fouten: "No Mistakes",
  doorzetter: "Perseverer",
  eerste_brief: "First Letter",
  perfecte_vorm: "Perfect Form",
  schrijver: "Writer",
  formele_meester: "Formal Master",
  schrijf_streak_7: "Writing Streak 7",
  eerste_luister: "First Listen",
  luisteraar: "Listener",
  perfect_gehoor: "Perfect Ear",
  eerste_woorden: "First Words",
  spreker: "Speaker",
  prater: "Chatterbox",
  klankmeester: "Sound Master",
  perfecte_uitspraak: "Perfect Pronunciation",
  spaans_eerste_les: "¡Hola!",
  spaans_unidad: "Unit Complete",
  spaans_tien: "Ten Spanish Lessons",
  spaans_a1: "Spanish A1",
};

const GOAL_OPTIONS = [
  { value: 5, label: "5", sub: "casual" },
  { value: 10, label: "10", sub: "steady" },
  { value: 15, label: "15", sub: "regular" },
  { value: 20, label: "20", sub: "serious" },
  { value: 30, label: "30", sub: "all in" },
];

const groupTitle = {
  margin: "18px 16px 6px",
  fontSize: 13, fontWeight: 600, letterSpacing: "0.3px", textTransform: "uppercase" as const,
};

/** "March", or "March 2025" when it isn't this year. */
function sinceLabel(iso: string | null | undefined): string {
  if (!iso) return "today";
  const d = new Date(iso);
  const month = d.toLocaleString("en-GB", { month: "long" });
  return d.getFullYear() === new Date().getFullYear() ? month : `${month} ${d.getFullYear()}`;
}

/** The detail on a path row: "Unit 2 · 34%", or the exam path's subtitle. */
function pathDetail(p: PathChip): string {
  const unit = p.subtitle.match(/^Unit \d+/)?.[0];
  if (p.pct === null) return p.subtitle.split(" · ")[0];
  return unit ? `${unit} · ${p.pct}%` : `${p.pct}%`;
}

const LEVEL_CARDS: { code: "A2" | "B1" | "B2"; name: string; available: boolean }[] = [
  { code: "A2", name: "Basic Dutch", available: true },
  { code: "B1", name: "Staatsexamen NT2 I", available: true },
  { code: "B2", name: "Staatsexamen NT2 II", available: false },
];

export function ProfileClient({ profile, activity, achievements, userId, avgScore, completedCount, writingAvgScore, writingCompletedCount, listeningAvgScore, listeningCompletedCount, lessonsCompletedByLevel, lessonTotalsByLevel, paths, wordsKnown }: Props) {
  const router = useRouter();
  const { isDark } = useTheme();
  const { mode, setMode } = useThemeMode();
  const { on: soundsOn, setOn: setSoundsOn } = useSoundsOn();
  const c = getColors(isDark);
  const setProfile = useAppStore((s) => s.setProfile);
  const [currentLevel, setCurrentLevel] = useState<"A2" | "B1" | "B2">(
    (profile?.current_level as "A2" | "B1" | "B2") ?? "A2",
  );
  const isB1 = currentLevel === "B1";
  // Keep separate state per level so toggling doesn't clobber the other level's edits.
  const [examDateA2, setExamDateA2] = useState(profile?.exam_target_date ?? "");
  const [writingExamDateA2, setWritingExamDateA2] = useState(profile?.writing_exam_target_date ?? "");
  const [knmExamDate, setKnmExamDate] = useState(profile?.knm_exam_target_date ?? "");
  const [listeningExamDateA2, setListeningExamDateA2] = useState(profile?.listening_exam_target_date ?? "");
  const [examDateB1, setExamDateB1] = useState(profile?.b1_exam_target_date ?? "");
  const [writingExamDateB1, setWritingExamDateB1] = useState(profile?.b1_writing_exam_target_date ?? "");
  const [listeningExamDateB1, setListeningExamDateB1] = useState(profile?.b1_listening_exam_target_date ?? "");
  const examDate = isB1 ? examDateB1 : examDateA2;
  const setExamDate = isB1 ? setExamDateB1 : setExamDateA2;
  const writingExamDate = isB1 ? writingExamDateB1 : writingExamDateA2;
  const setWritingExamDate = isB1 ? setWritingExamDateB1 : setWritingExamDateA2;
  const listeningExamDate = isB1 ? listeningExamDateB1 : listeningExamDateA2;
  const setListeningExamDate = isB1 ? setListeningExamDateB1 : setListeningExamDateA2;
  const [examCompletedA2, setExamCompletedA2] = useState(profile?.exam_completed ?? false);
  const [writingExamCompletedA2, setWritingExamCompletedA2] = useState(profile?.writing_exam_completed ?? false);
  const [knmExamCompleted, setKnmExamCompleted] = useState(profile?.knm_exam_completed ?? false);
  const [listeningExamCompletedA2, setListeningExamCompletedA2] = useState(profile?.listening_exam_completed ?? false);
  const [examCompletedB1, setExamCompletedB1] = useState(profile?.b1_exam_completed ?? false);
  const [writingExamCompletedB1, setWritingExamCompletedB1] = useState(profile?.b1_writing_exam_completed ?? false);
  const [listeningExamCompletedB1, setListeningExamCompletedB1] = useState(profile?.b1_listening_exam_completed ?? false);
  const examCompleted = isB1 ? examCompletedB1 : examCompletedA2;
  const writingExamCompleted = isB1 ? writingExamCompletedB1 : writingExamCompletedA2;
  const listeningExamCompleted = isB1 ? listeningExamCompletedB1 : listeningExamCompletedA2;
  const [goalMinutes, setGoalMinutes] = useState(profile?.daily_goal_minutes ?? 20);
  const [editingExam, setEditingExam] = useState(false);
  const [editingWritingExam, setEditingWritingExam] = useState(false);
  const [editingKnmExam, setEditingKnmExam] = useState(false);
  const [editingListeningExam, setEditingListeningExam] = useState(false);

  if (!profile) return null;

  const daysUntilExam = getDaysUntilExam(examDate);
  const daysUntilWritingExam = getDaysUntilExam(writingExamDate);
  const daysUntilKnmExam = getDaysUntilExam(knmExamDate);
  const daysUntilListeningExam = getDaysUntilExam(listeningExamDate);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const xpBars = activity.length > 0
    ? activity.map((a) => a.xp_earned)
    : [0];
  const maxXP = Math.max(...xpBars, 1);

  const saveFields = async (fields: Record<string, unknown>) => {
    const supabase = createClient();
    const { data } = await (supabase as any)
      .from("profiles")
      .update(fields)
      .eq("id", userId)
      .select()
      .single();
    if (data) setProfile(data);
  };

  type A2CompletionCol = "exam_completed" | "writing_exam_completed" | "knm_exam_completed" | "listening_exam_completed";
  const toggleExamCompleted = async (
    column: A2CompletionCol,
    next: boolean,
  ) => {
    // Map A2 column → B1 column when on B1 (KNM has no B1 equivalent).
    const dbColumn = isB1 && column !== "knm_exam_completed"
      ? ({
          exam_completed: "b1_exam_completed",
          writing_exam_completed: "b1_writing_exam_completed",
          listening_exam_completed: "b1_listening_exam_completed",
        } as Record<A2CompletionCol, string>)[column]
      : column;
    const settersA2: Record<A2CompletionCol, (v: boolean) => void> = {
      exam_completed: setExamCompletedA2,
      writing_exam_completed: setWritingExamCompletedA2,
      knm_exam_completed: setKnmExamCompleted,
      listening_exam_completed: setListeningExamCompletedA2,
    };
    const settersB1: Partial<Record<A2CompletionCol, (v: boolean) => void>> = {
      exam_completed: setExamCompletedB1,
      writing_exam_completed: setWritingExamCompletedB1,
      listening_exam_completed: setListeningExamCompletedB1,
    };
    const setter = (isB1 ? settersB1[column] : settersA2[column]) ?? settersA2[column];
    setter(next);
    const supabase = createClient();
    const { data } = await (supabase as any)
      .from("profiles")
      .update({ [dbColumn]: next })
      .eq("id", userId)
      .select()
      .single();
    if (data) setProfile(data);
  };

  const switchLevel = async (next: "A2" | "B1" | "B2") => {
    if (next === currentLevel) return;
    setCurrentLevel(next);
    const supabase = createClient();
    const { data } = await (supabase as any)
      .from("profiles")
      .update({ current_level: next })
      .eq("id", userId)
      .select()
      .single();
    if (data) setProfile(data);
    // Force a router refresh so server pages pick up the new level filter.
    router.refresh();
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  };

  return (
    <Screen>
      <main style={{ padding: `${screenTopPad} 20px 20px`, display: "flex", flexDirection: "column", gap: 26 }}>

        {/* ── You ── */}
        <section>
          <h1 style={{ margin: 0, fontFamily: font.body, fontWeight: 800, fontSize: 34, lineHeight: "40px", letterSpacing: "-0.5px", color: c.ink }}>You</h1>

          <div style={{ marginTop: 14, padding: "14px 16px", borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 56, height: 56, flex: "none", borderRadius: 28, background: c.coSoft, color: c.co, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: font.body, fontWeight: 900, fontSize: 24, overflow: "hidden" }}>
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                getInitials(profile.username)
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: font.body, fontWeight: 800, fontSize: 20, lineHeight: "25px", color: c.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{profile.username}</div>
              <div style={{ fontSize: 14, lineHeight: "19px", color: c.ink45 }}>
                {paths.length} {paths.length === 1 ? "path" : "paths"} · learning since {sinceLabel(profile.created_at)}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
            {[
              { icon: "flame", fg: c.flame, value: String(profile.streak_days), label: "Day streak" },
              { icon: "bolt", fg: c.gold, value: profile.xp_total.toLocaleString(), label: "Total XP" },
              { icon: "book", fg: c.co, value: wordsKnown.toLocaleString(), label: "Words known" },
            ].map((stat) => (
              <div key={stat.label} style={{ padding: 12, borderRadius: 20, background: c.card, boxShadow: c.shadowSoft }}>
                <Icon name={stat.icon} size={18} color={stat.fg} />
                <div style={{ marginTop: 4, fontFamily: font.body, fontWeight: 900, fontSize: 22, lineHeight: "26px", color: c.ink }}>{stat.value}</div>
                <div style={{ fontSize: 12, color: c.ink45 }}>{stat.label}</div>
              </div>
            ))}
          </div>

          <h2 style={{ ...groupTitle, color: c.ink45 }}>Paths</h2>
          <div style={{ borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, overflow: "hidden" }}>
            {paths.map((p, i) => (
              <Link
                key={p.path}
                href={pathHref(p.path)}
                style={{ minHeight: 50, padding: "8px 16px", display: "flex", alignItems: "center", gap: 12, color: c.ink, textDecoration: "none", borderTop: i === 0 ? "none" : `0.5px solid ${c.line}` }}
              >
                <PathBadge path={p.path} isDark={isDark} size={30} />
                <span style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>{pathName(p.path)}</span>
                <span style={{ fontSize: 14, color: c.ink45 }}>{pathDetail(p)}</span>
              </Link>
            ))}
            <Link
              href="/paths"
              style={{ minHeight: 50, padding: "0 16px", display: "flex", alignItems: "center", gap: 12, color: c.co, textDecoration: "none", borderTop: paths.length ? `0.5px solid ${c.line}` : "none", fontSize: 16, fontWeight: 600 }}
            >
              <span style={{ width: 30, display: "flex", justifyContent: "center" }}><Icon name="plus" size={20} strokeWidth={2.6} /></span>
              Add a path
            </Link>
          </div>

          <h2 style={{ ...groupTitle, color: c.ink45 }}>Settings</h2>
          <div style={{ borderRadius: 22, background: c.card, boxShadow: c.shadowSoft, overflow: "hidden" }}>
            <div style={{ minHeight: 54, padding: "0 12px 0 16px", display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>Appearance</span>
              <div role="radiogroup" aria-label="Appearance" style={{ height: 34, padding: 3, borderRadius: 17, background: c.fill, display: "flex" }}>
                {(["light", "dark", "auto"] as const).map((m) => {
                  const on = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setMode(m)}
                      style={{
                        height: 28, padding: "0 12px", borderRadius: 14, border: "none", cursor: "pointer",
                        background: on ? c.card : "transparent", color: on ? c.ink : c.ink45,
                        boxShadow: on ? "0 1px 3px rgba(0,0,0,.12)" : "none",
                        fontFamily: font.headline, fontWeight: 700, fontSize: 13,
                      }}
                    >
                      {m === "light" ? "Light" : m === "dark" ? "Dark" : "Auto"}
                    </button>
                  );
                })}
              </div>
            </div>
            <div style={{ minHeight: 50, padding: "0 16px", display: "flex", alignItems: "center", gap: 12, borderTop: `0.5px solid ${c.line}` }}>
              <span style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>Sounds</span>
              <button
                type="button"
                role="switch"
                aria-checked={soundsOn}
                aria-label="Answer sounds"
                onClick={() => setSoundsOn(!soundsOn)}
                style={{ position: "relative", width: 51, height: 31, flex: "none", borderRadius: 16, border: "none", padding: 0, cursor: "pointer", background: soundsOn ? c.gr : c.fill, transition: "background 0.2s" }}
              >
                <span style={{ position: "absolute", top: 2, left: soundsOn ? 22 : 2, width: 27, height: 27, borderRadius: 14, background: "#fff", boxShadow: "0 2px 4px rgba(0,0,0,.2)", transition: "left 0.2s" }} />
              </button>
            </div>
            <label style={{ position: "relative", minHeight: 50, padding: "0 16px", display: "flex", alignItems: "center", gap: 8, borderTop: `0.5px solid ${c.line}`, cursor: "pointer" }}>
              <span style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>Daily goal</span>
              <span style={{ fontSize: 15, color: c.ink45 }}>{goalMinutes} min</span>
              <Icon name="chevronRight" size={16} color={c.ink25} strokeWidth={2.6} />
              <select
                aria-label="Daily goal"
                value={goalMinutes}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setGoalMinutes(v);
                  void saveFields({ daily_goal_minutes: v });
                }}
                style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", fontSize: 16 }}
              >
                {GOAL_OPTIONS.map((g) => (
                  <option key={g.value} value={g.value}>{g.value} min · {g.sub}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={handleSignOut}
              style={{ width: "100%", minHeight: 50, padding: "0 16px", display: "flex", alignItems: "center", border: "none", borderTop: `0.5px solid ${c.line}`, background: "transparent", cursor: "pointer", fontFamily: font.headline, fontSize: 16, fontWeight: 600, color: c.rd, textAlign: "left" }}
            >
              Sign out
            </button>
          </div>
        </section>

        {/* ── Level Path Cards ── */}
        <section>
          <h3 style={{ fontSize: 12, textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.05em", color: c.onSurfaceVariant, marginBottom: 16, marginLeft: 4 }}>
            Inburgering level
          </h3>
          <div style={{ display: "flex", gap: 16, overflowX: "auto", paddingBottom: 16 }} className="no-scrollbar">
            {LEVEL_CARDS.map((lvl) => {
              const isActive = lvl.code === currentLevel;
              const cardTotal = lessonTotalsByLevel[lvl.code] ?? 0;
              const cardDone = lessonsCompletedByLevel[lvl.code] ?? 0;
              const pct = lvl.available && cardTotal > 0
                ? Math.min(100, Math.round((cardDone / cardTotal) * 100))
                : 0;
              const dim = !lvl.available;
              return (
                <button
                  type="button"
                  key={lvl.code}
                  onClick={() => lvl.available && switchLevel(lvl.code)}
                  disabled={!lvl.available}
                  aria-pressed={isActive}
                  style={{
                    minWidth: 190, padding: 18, borderRadius: 20,
                    display: "flex", flexDirection: "column", gap: 12,
                    background: isActive ? c.card : c.card2,
                    border: `1.5px solid ${isActive ? c.co : c.line}`,
                    opacity: dim ? 0.4 : 1,
                    cursor: lvl.available ? "pointer" : "default",
                    textAlign: "left",
                    fontFamily: font.headline,
                    transition: "border-color 0.2s, background 0.2s",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <span style={{ fontFamily: font.body, fontSize: 26, lineHeight: 1, color: lvl.available ? c.co : c.ink25 }}>{lvl.code}</span>
                    {lvl.available ? (
                      isActive ? (
                        <span style={{ fontSize: 12, fontWeight: 800, color: c.primary, textTransform: "uppercase", letterSpacing: "0.05em" }}>Active</span>
                      ) : (
                        <span style={{ fontSize: 12, fontWeight: 700, color: c.primary }}>{pct}%</span>
                      )
                    ) : (
                      <span className="mso" style={{ color: c.outline, fontSize: 20 }}>lock</span>
                    )}
                  </div>
                  <p style={{ fontSize: 13.5, fontWeight: 600, color: c.ink, margin: 0 }}>{lvl.name}</p>
                  {lvl.available ? (
                    <div style={{ width: "100%", height: 6, background: c.surfaceHighest, borderRadius: 9999, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${pct}%`, background: c.primary }} />
                    </div>
                  ) : (
                    <span style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", color: c.outline }}>Coming soon</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* ── Accuracy Rings + XP History ── */}
        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
            {/* Reading ring */}
            <div style={{
              background: c.card, boxShadow: c.shadowSoft, padding: 16, borderRadius: 18,
              display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
              }}>
              <div style={{ position: "relative", width: 72, height: 72 }}>
                <svg width={72} height={72} style={{ transform: "rotate(-90deg)" }}>
                  <circle cx={36} cy={36} r={28} fill="transparent" stroke={c.sunk} strokeWidth={6} />
                  <circle cx={36} cy={36} r={28} fill="transparent" stroke={c.co} strokeWidth={6}
                    strokeDasharray={176} strokeDashoffset={176 - (avgScore / 100) * 176} />
                </svg>
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span className="mso" style={{ fontSize: 16, color: c.co }}>menu_book</span>
                </div>
              </div>
              <span style={{ fontFamily: font.body, fontSize: 24, lineHeight: 1, color: c.co }}>{avgScore}%</span>
              <p style={{ fontSize: 10, fontWeight: 700, color: c.onSurfaceVariant, margin: 0, textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "center" }}>
                Reading avg<br />{completedCount} lessons
              </p>
            </div>
            {/* Writing ring */}
            <div style={{
              background: c.card, boxShadow: c.shadowSoft, padding: 16, borderRadius: 18,
              display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
              }}>
              <div style={{ position: "relative", width: 72, height: 72 }}>
                <svg width={72} height={72} style={{ transform: "rotate(-90deg)" }}>
                  <circle cx={36} cy={36} r={28} fill="transparent" stroke={c.sunk} strokeWidth={6} />
                  <circle cx={36} cy={36} r={28} fill="transparent" stroke={c.or} strokeWidth={6}
                    strokeDasharray={176} strokeDashoffset={176 - (writingAvgScore / 100) * 176} />
                </svg>
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span className="mso" style={{ fontSize: 16, color: c.or }}>edit_note</span>
                </div>
              </div>
              <span style={{ fontFamily: font.body, fontSize: 24, lineHeight: 1, color: c.or }}>{writingAvgScore}%</span>
              <p style={{ fontSize: 10, fontWeight: 700, color: c.onSurfaceVariant, margin: 0, textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "center" }}>
                Writing avg<br />{writingCompletedCount} tasks
              </p>
            </div>
            {/* Listening ring */}
            <div style={{
              background: c.card, boxShadow: c.shadowSoft, padding: 16, borderRadius: 18,
              display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
              }}>
              <div style={{ position: "relative", width: 72, height: 72 }}>
                <svg width={72} height={72} style={{ transform: "rotate(-90deg)" }}>
                  <circle cx={36} cy={36} r={28} fill="transparent" stroke={c.sunk} strokeWidth={6} />
                  <circle cx={36} cy={36} r={28} fill="transparent" stroke={c.gr} strokeWidth={6}
                    strokeDasharray={176} strokeDashoffset={176 - (listeningAvgScore / 100) * 176} />
                </svg>
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span className="mso" style={{ fontSize: 16, color: c.gr }}>headphones</span>
                </div>
              </div>
              <span style={{ fontFamily: font.body, fontSize: 24, lineHeight: 1, color: c.gr }}>{listeningAvgScore}%</span>
              <p style={{ fontSize: 10, fontWeight: 700, color: c.onSurfaceVariant, margin: 0, textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "center" }}>
                Listening avg<br />{listeningCompletedCount} tasks
              </p>
            </div>
          </div>

          {activity.length > 0 && (
            <div style={{ background: c.card, boxShadow: c.shadowSoft, padding: 18, borderRadius: 18, display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                <h4 style={{ fontSize: 12, textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.05em", margin: 0 }}>XP History</h4>
                <span style={{ fontSize: 12, fontWeight: 700, color: c.onSurfaceVariant }}>Last 30 days</span>
              </div>
              <div style={{ height: 128, width: "100%", display: "flex", alignItems: "flex-end", gap: 3 }}>
                {xpBars.map((xp, i) => {
                  const h = maxXP > 0 ? (xp / maxXP) * 100 : 0;
                  const isMax = xp === maxXP && xp > 0;
                  return (
                    <div key={i} style={{
                      flex: 1, borderRadius: "2px 2px 0 0", minHeight: 4,
                      height: `${Math.max(h, 4)}%`,
                      background: isMax ? c.or : c.sunk,
                    }} />
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* ── Settings Card ── */}
        <section style={{ background: c.card, boxShadow: c.shadowSoft, padding: 18, borderRadius: 18, display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ fontFamily: font.body, fontWeight: 400, fontSize: 24, letterSpacing: "-0.01em", margin: 0, color: c.ink }}>Exam dates</h3>
            <span className="mso" style={{ color: c.onSurfaceVariant, fontSize: 24 }}>settings</span>
          </div>

          {/* Reading Exam Date */}
          <div style={{
            display: "flex", flexDirection: "column", gap: 8,
            padding: 16, background: c.surfaceLowest, borderRadius: 16,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="mso" style={{ color: c.primary, fontSize: 20 }}>menu_book</span>
                <span style={{ fontSize: 14, fontWeight: 700 }}>Reading exam date</span>
              </div>
              {examCompleted ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 800, color: c.gr, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  <span className="mso mso-fill" style={{ fontSize: 16 }}>check_circle</span>
                  Completed
                </span>
              ) : daysUntilExam !== null && daysUntilExam > 0 && !editingExam ? (
                <button
                  onClick={() => setEditingExam(true)}
                  style={{
                    background: "transparent", border: "none", cursor: "pointer",
                    display: "flex", alignItems: "center", gap: 6, padding: 0,
                    fontFamily: font.headline,
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 900, color: c.error }}>{daysUntilExam} Days!</span>
                  <span className="mso" style={{ fontSize: 16, color: c.outline }}>edit</span>
                </button>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                    style={{
                      border: "none", background: "transparent", fontSize: 14, fontWeight: 700,
                      color: c.onSurface, fontFamily: font.headline, outline: "none",
                    }}
                  />
                  {editingExam && (
                    <button onClick={() => { setEditingExam(false); saveFields(isB1 ? { b1_exam_target_date: examDate || null } : { exam_target_date: examDate || null }); }} style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0 }}>
                      <span className="mso" style={{ fontSize: 18, color: c.primary }}>check</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            <button
              onClick={() => toggleExamCompleted("exam_completed", !examCompleted)}
              style={{
                alignSelf: "flex-start", background: "transparent", border: "none", cursor: "pointer",
                padding: 0, fontSize: 11, fontWeight: 700, color: c.primary, fontFamily: font.headline,
                textTransform: "uppercase", letterSpacing: "0.05em",
              }}
            >
              {examCompleted ? "Undo completion" : "Mark as completed"}
            </button>
          </div>

          {/* Writing Exam Date */}
          <div style={{
            display: "flex", flexDirection: "column", gap: 8,
            padding: 16, background: c.surfaceLowest, borderRadius: 16,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="mso" style={{ color: c.secondary, fontSize: 20 }}>edit_note</span>
                <span style={{ fontSize: 14, fontWeight: 700 }}>Writing exam date</span>
              </div>
              {writingExamCompleted ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 800, color: c.gr, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  <span className="mso mso-fill" style={{ fontSize: 16 }}>check_circle</span>
                  Completed
                </span>
              ) : daysUntilWritingExam !== null && daysUntilWritingExam > 0 && !editingWritingExam ? (
                <button
                  onClick={() => setEditingWritingExam(true)}
                  style={{
                    background: "transparent", border: "none", cursor: "pointer",
                    display: "flex", alignItems: "center", gap: 6, padding: 0,
                    fontFamily: font.headline,
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 900, color: c.secondary }}>{daysUntilWritingExam} Dagen!</span>
                  <span className="mso" style={{ fontSize: 16, color: c.outline }}>edit</span>
                </button>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="date"
                    value={writingExamDate}
                    onChange={(e) => setWritingExamDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                    style={{
                      border: "none", background: "transparent", fontSize: 14, fontWeight: 700,
                      color: c.onSurface, fontFamily: font.headline, outline: "none",
                    }}
                  />
                  {editingWritingExam && (
                    <button onClick={() => { setEditingWritingExam(false); saveFields(isB1 ? { b1_writing_exam_target_date: writingExamDate || null } : { writing_exam_target_date: writingExamDate || null }); }} style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0 }}>
                      <span className="mso" style={{ fontSize: 18, color: c.secondary }}>check</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            <button
              onClick={() => toggleExamCompleted("writing_exam_completed", !writingExamCompleted)}
              style={{
                alignSelf: "flex-start", background: "transparent", border: "none", cursor: "pointer",
                padding: 0, fontSize: 11, fontWeight: 700, color: c.secondary, fontFamily: font.headline,
                textTransform: "uppercase", letterSpacing: "0.05em",
              }}
            >
              {writingExamCompleted ? "Undo completion" : "Mark as completed"}
            </button>
          </div>

          {/* KNM Exam Date — A2 inburgering only; not part of Programma I (B1). */}
          {!isB1 && (
          <div style={{
            display: "flex", flexDirection: "column", gap: 8,
            padding: 16, background: c.surfaceLowest, borderRadius: 16,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="mso" style={{ color: c.tertiary, fontSize: 20 }}>public</span>
                <span style={{ fontSize: 14, fontWeight: 700 }}>KNM exam date</span>
              </div>
              {knmExamCompleted ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 800, color: c.gr, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  <span className="mso mso-fill" style={{ fontSize: 16 }}>check_circle</span>
                  Completed
                </span>
              ) : daysUntilKnmExam !== null && daysUntilKnmExam > 0 && !editingKnmExam ? (
                <button
                  onClick={() => setEditingKnmExam(true)}
                  style={{
                    background: "transparent", border: "none", cursor: "pointer",
                    display: "flex", alignItems: "center", gap: 6, padding: 0,
                    fontFamily: font.headline,
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 900, color: c.tertiary }}>{daysUntilKnmExam} Dagen!</span>
                  <span className="mso" style={{ fontSize: 16, color: c.outline }}>edit</span>
                </button>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="date"
                    value={knmExamDate}
                    onChange={(e) => setKnmExamDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                    style={{
                      border: "none", background: "transparent", fontSize: 14, fontWeight: 700,
                      color: c.onSurface, fontFamily: font.headline, outline: "none",
                    }}
                  />
                  {editingKnmExam && (
                    <button onClick={() => { setEditingKnmExam(false); saveFields({ knm_exam_target_date: knmExamDate || null }); }} style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0 }}>
                      <span className="mso" style={{ fontSize: 18, color: c.tertiary }}>check</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            <button
              onClick={() => toggleExamCompleted("knm_exam_completed", !knmExamCompleted)}
              style={{
                alignSelf: "flex-start", background: "transparent", border: "none", cursor: "pointer",
                padding: 0, fontSize: 11, fontWeight: 700, color: c.tertiary, fontFamily: font.headline,
                textTransform: "uppercase", letterSpacing: "0.05em",
              }}
            >
              {knmExamCompleted ? "Undo completion" : "Mark as completed"}
            </button>
          </div>
          )}

          {/* Listening Exam Date */}
          <div style={{
            display: "flex", flexDirection: "column", gap: 8,
            padding: 16, background: c.surfaceLowest, borderRadius: 16,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="mso" style={{ color: c.primary, fontSize: 20 }}>headphones</span>
                <span style={{ fontSize: 14, fontWeight: 700 }}>Listening exam date</span>
              </div>
              {listeningExamCompleted ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 800, color: c.gr, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  <span className="mso mso-fill" style={{ fontSize: 16 }}>check_circle</span>
                  Completed
                </span>
              ) : daysUntilListeningExam !== null && daysUntilListeningExam > 0 && !editingListeningExam ? (
                <button
                  onClick={() => setEditingListeningExam(true)}
                  style={{
                    background: "transparent", border: "none", cursor: "pointer",
                    display: "flex", alignItems: "center", gap: 6, padding: 0,
                    fontFamily: font.headline,
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 900, color: c.primary }}>{daysUntilListeningExam} Dagen!</span>
                  <span className="mso" style={{ fontSize: 16, color: c.outline }}>edit</span>
                </button>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="date"
                    value={listeningExamDate}
                    onChange={(e) => setListeningExamDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                    style={{
                      border: "none", background: "transparent", fontSize: 14, fontWeight: 700,
                      color: c.onSurface, fontFamily: font.headline, outline: "none",
                    }}
                  />
                  {editingListeningExam && (
                    <button onClick={() => { setEditingListeningExam(false); saveFields(isB1 ? { b1_listening_exam_target_date: listeningExamDate || null } : { listening_exam_target_date: listeningExamDate || null }); }} style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0 }}>
                      <span className="mso" style={{ fontSize: 18, color: c.primary }}>check</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            <button
              onClick={() => toggleExamCompleted("listening_exam_completed", !listeningExamCompleted)}
              style={{
                alignSelf: "flex-start", background: "transparent", border: "none", cursor: "pointer",
                padding: 0, fontSize: 11, fontWeight: 700, color: c.primary, fontFamily: font.headline,
                textTransform: "uppercase", letterSpacing: "0.05em",
              }}
            >
              {listeningExamCompleted ? "Undo completion" : "Mark as completed"}
            </button>
          </div>

        </section>

        {/* ── Paspoort ──
            The design frames achievements as passport stamps: a slightly
            rotated, stamped-looking tile for anything earned and a dashed
            outline for anything not. */}
        <section>
          <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 12 }}>
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", color: c.ink45 }}>
              Achievements
            </span>
            <span style={{ flex: 1, height: 1, background: c.line }} />
            <span style={{ fontSize: 10.5, fontWeight: 600, color: c.ink45, flex: "none" }}>
              {unlockedCount} / {achievements.length}
            </span>
          </div>

          <p style={{ fontSize: 13, lineHeight: 1.6, color: c.ink70, margin: "0 0 14px" }}>
            Nothing in this country is real until something gets stamped. Same here.
          </p>

          <ProgressBar
            c={c}
            pct={achievements.length > 0 ? (unlockedCount / achievements.length) * 100 : 0}
            height={6}
            fill={c.or}
          />

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginTop: 16 }}>
            {achievements.map((ach) => {
              const label = ACHIEVEMENT_TITLES[ach.key] ?? ach.title;
              return (
                <span
                  key={ach.id}
                  title={`${label} — ${ach.description}`}
                  style={{
                    aspectRatio: "1",
                    borderRadius: 13,
                    background: ach.unlocked ? c.orSoft : "transparent",
                    border: `1.5px ${ach.unlocked ? "solid" : "dashed"} ${ach.unlocked ? c.or : c.line}`,
                    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                    gap: 4, padding: 4,
                    opacity: ach.unlocked ? 1 : 0.5,
                    transform: ach.unlocked ? "rotate(-7deg)" : "none",
                  }}
                >
                  <span style={{ fontSize: 18, lineHeight: 1 }}>{ach.icon}</span>
                  <span
                    style={{
                      fontSize: 6.5, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase",
                      color: ach.unlocked ? c.orInk : c.ink45,
                      textAlign: "center", lineHeight: 1.2,
                    }}
                  >
                    {label}
                  </span>
                </span>
              );
            })}
          </div>
        </section>

      </main>
    </Screen>
  );
}
