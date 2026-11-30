"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store";
import { useTheme, getColors, font, type Palette } from "@/lib/use-theme";
import {
  Screen, GlassHeader, Kicker, Display, Card, Chip, ProgressBar, Segmented,
  primaryButton, secondaryButton,
} from "@/components/ui/screen";
import { PronunciationRecorder, ScoreRing, scoreTone } from "@/components/speaking/pronunciation-recorder";
import { KIND_LABELS, KIND_ICONS } from "../speaking-map-client";
import { getAmsterdamDate } from "@/lib/utils";
import { checkAndUnlockAchievements } from "@/lib/achievements";
import type { ItemOutcome } from "@/lib/speech/types";
import { primeSpeech, speakDutch, stopSpeaking, warmDutchVoices } from "@/lib/speech/voice";
import type { SpeakingItem, SpeakingTaskWithItems, UserSpeakingProgress } from "@/lib/supabase/types";

interface Props {
  task: SpeakingTaskWithItems;
  progress: UserSpeakingProgress | null;
  userId: string;
  nextTaskId: number | null;
  /** server has an Azure key; otherwise the recorder uses free browser feedback */
  azureEnabled: boolean;
}

type Phase = "intro" | "practice" | "saving" | "review";
type Mode = "read" | "memory";

/** Role-play learner lines must reach this score to move on (or be skipped). */
const ROLEPLAY_MIN_SCORE = 60;

/** Minimal **bold** support for the coaching tips. */
function rich(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={i} style={{ fontWeight: 700 }}>{part.slice(2, -2)}</strong>
      : <span key={i}>{part}</span>,
  );
}

/**
 * Wall-clock read for session timing. Only ever called from event handlers
 * and completion callbacks; kept outside the component so the React Compiler
 * doesn't mistake those (reachable from async callbacks) for render code.
 */
function nowMs(): number {
  return Date.now();
}

function stars(score: number | null): number {
  if (score === null) return 0;
  if (score >= 90) return 3;
  if (score >= 75) return 2;
  if (score >= 60) return 1;
  return 0;
}

export function SpeakingPlayer({ task, progress, userId, nextTaskId, azureEnabled }: Props) {
  const { isDark } = useTheme();
  const c = getColors(isDark);
  const supabase = useMemo(() => createClient(), []);
  const updateXP = useAppStore((s) => s.updateXP);
  const addToast = useAppStore((s) => s.addToast);

  const isRoleplay = task.kind === "roleplay";
  const items = task.items;
  // The lines the learner says (scored); partner lines are only played.
  const spoken = useMemo(() => items.filter((i) => i.role !== "partner"), [items]);

  const [phase, setPhase] = useState<Phase>("intro");
  const [mode, setMode] = useState<Mode>("read");
  const [cursor, setCursor] = useState(0); // index into `items` (role-play) or `spoken` (drills)
  const [outcomes, setOutcomes] = useState<Record<number, ItemOutcome>>({});
  const [summary, setSummary] = useState<{ score: number | null; xp: number; saved: boolean } | null>(null);

  const startedAtRef = useRef(0);
  const partnerAudioRef = useRef<HTMLAudioElement | null>(null);
  const [partnerPlaying, setPartnerPlaying] = useState(false);
  // Mirrors of state read from async callbacks (audio/speech ends), so those
  // never act on a stale render's values.
  const cursorRef = useRef(0);
  const phaseRef = useRef<Phase>("intro");
  const outcomesRef = useRef<Record<number, ItemOutcome>>({});
  const playGenRef = useRef(0);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    void warmDutchVoices();
    return () => {
      partnerAudioRef.current?.pause();
      stopSpeaking();
    };
  }, []);

  /** Plays a file to its end; resolves on end, pause or error. */
  const playFile = (url: string): Promise<void> => {
    if (!partnerAudioRef.current) partnerAudioRef.current = new Audio();
    const el = partnerAudioRef.current;
    el.pause();
    el.src = url;
    el.currentTime = 0;
    return new Promise((resolve) => {
      el.onended = () => resolve();
      el.onpause = () => resolve();
      el.onerror = () => resolve();
      el.play().catch(() => resolve());
    });
  };

  /**
   * Speaks a partner line: the generated file if there is one, otherwise the
   * device's Dutch voice (a different one from the learner's model line where
   * the device has two). With `advanceFrom`, moves on once it finishes —
   * unless something else has started playing or the cursor moved meanwhile.
   */
  const playPartner = (item: SpeakingItem, advanceFrom: number | null) => {
    partnerAudioRef.current?.pause();
    stopSpeaking();
    const gen = ++playGenRef.current;
    setPartnerPlaying(true);
    const done = item.audio_url ? playFile(item.audio_url) : speakDutch(item.text_nl, { variant: 1 });
    void done.then(() => {
      if (playGenRef.current !== gen) return;
      setPartnerPlaying(false);
      if (advanceFrom === null) return;
      setTimeout(() => {
        if (playGenRef.current === gen && cursorRef.current === advanceFrom && phaseRef.current === "practice") {
          advanceRoleplay(advanceFrom);
        }
      }, 350);
    });
  };

  const begin = () => {
    startedAtRef.current = nowMs();
    outcomesRef.current = {};
    setOutcomes({});
    cursorRef.current = 0;
    setCursor(0);
    setSummary(null);
    phaseRef.current = "practice";
    setPhase("practice");
    // iOS only lets speech start from a tap; whatever speaks first inside this
    // one unlocks it for the session. A role-play opens with the partner, so
    // that line does it; drills autoplay later, so prime with a silent one.
    if (isRoleplay && items[0]?.role === "partner") playPartner(items[0], 0);
    else primeSpeech();
  };

  const advanceRoleplay = (from: number) => {
    const next = from + 1;
    if (next >= items.length) {
      void finish();
      return;
    }
    cursorRef.current = next;
    setCursor(next);
    if (items[next].role === "partner") playPartner(items[next], next);
  };

  const recordOutcome = (itemId: number, o: ItemOutcome) => {
    outcomesRef.current = { ...outcomesRef.current, [itemId]: o };
    setOutcomes(outcomesRef.current);
  };

  /* ── completion: mirror listening-player's order exactly ── */
  const finish = async () => {
    phaseRef.current = "saving";
    setPhase("saving");
    playGenRef.current++;
    partnerAudioRef.current?.pause();
    stopSpeaking();
    const all = outcomesRef.current;

    const scoredPron = spoken
      .map((i) => all[i.id])
      .filter((o): o is Extract<ItemOutcome, { scored: true }> => !!o && o.scored)
      .map((o) => o.result.pron);
    const score = scoredPron.length > 0 ? Math.round(scoredPron.reduce((a, b) => a + b, 0) / scoredPron.length) : null;
    // A heavy accent still earns half; an unscored (by-ear) session earns half.
    const xpAwarded = Math.round((task.xp_reward * Math.max(score ?? 50, 50)) / 100);
    const now = new Date().toISOString();
    const today = getAmsterdamDate();
    const elapsedSeconds = Math.floor((nowMs() - startedAtRef.current) / 1000);

    const sb = supabase as unknown as {
      from: (t: string) => {
        insert: (p: unknown) => Promise<{ error: unknown }>;
        upsert: (p: unknown) => Promise<{ error: unknown }>;
      };
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: unknown }>;
    };

    // 1. Attempt log (one row per spoken item — its best try)
    const attemptRows = spoken
      .filter((i) => all[i.id])
      .map((i) => {
        const o = all[i.id];
        return o.scored
          ? {
              user_id: userId, task_id: task.id, item_id: i.id, scored: true,
              pron: o.result.pron, accuracy: o.result.accuracy, fluency: o.result.fluency,
              completeness: o.result.completeness, words: o.result.words,
            }
          : { user_id: userId, task_id: task.id, item_id: i.id, scored: false };
      });
    if (attemptRows.length > 0) {
      const { error } = await sb.from("user_speaking_attempts").insert(attemptRows);
      if (error) console.error("speaking attempts insert failed", error);
    }

    // 2. Progress row
    const bestScore = score === null ? progress?.best_score ?? null : Math.max(score, progress?.best_score ?? 0);
    const { error: progErr } = await sb.from("user_speaking_progress").upsert({
      user_id: userId,
      task_id: task.id,
      status: "completed",
      best_score: bestScore,
      attempts: (progress?.attempts ?? 0) + 1,
      last_attempt_at: now,
      completed_at: now,
    });
    if (progErr) {
      console.error("speaking progress upsert failed", progErr);
      addToast({ type: "error", title: "Couldn't save your progress", message: "Check your connection and try again." });
      setSummary({ score, xp: 0, saved: false });
      setPhase("review");
      return;
    }

    // 3. No unlock write: availability is positional (see speaking/page.tsx).

    // 4. XP + streak + daily activity + speaking counters, one parallel wave.
    const results = await Promise.all([
      sb.rpc("increment_xp", { p_user_id: userId, p_amount: xpAwarded }),
      sb.rpc("increment_streak", { p_user_id: userId }),
      sb.rpc("upsert_daily_activity", {
        p_user_id: userId, p_date: today,
        p_xp: xpAwarded, p_minutes: Math.max(1, Math.ceil(elapsedSeconds / 60)),
        p_lessons: 1, p_words: 0,
      }),
      sb.rpc("increment_track_stats", {
        p_user_id: userId, p_track: "speaking", p_xp: xpAwarded, p_completed: 1,
      }),
    ]);
    for (const r of results) if (r?.error) console.error("speaking completion RPC failed", r.error);

    updateXP(xpAwarded);

    // 5. Achievements + bonus XP
    const unlocked = await checkAndUnlockAchievements(supabase as never, userId, {
      track: "speaking",
      score: score ?? 0,
      timeSpentSeconds: elapsedSeconds,
    });
    let bonusXP = 0;
    for (const a of unlocked) {
      bonusXP += a.xp_reward;
      addToast({ type: "achievement", title: `${a.icon} ${a.title}`, xp: a.xp_reward });
    }
    if (bonusXP > 0) {
      await sb.rpc("increment_xp", { p_user_id: userId, p_amount: bonusXP });
      updateXP(bonusXP);
    }
    if (unlocked.length === 0 && score !== null && score >= 80) {
      addToast({ type: "success", title: "Goed gesproken!", message: `Score: ${score}`, xp: xpAwarded });
    }

    setSummary({ score, xp: xpAwarded, saved: true });
    setPhase("review");
  };

  /* ═══ Intro ═══ */
  if (phase === "intro") {
    return (
      <Screen immersive>
        <GlassHeader c={c} back="/speaking" closeIcon title={task.title} />
        <div style={{ padding: "22px 20px calc(var(--app-safe-bottom, 0px) + 20px)", display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <span className="mso mso-fill" style={{ fontSize: 18, color: c.co }}>{KIND_ICONS[task.kind]}</span>
              <Kicker c={c} color={c.co}>{KIND_LABELS[task.kind]} · {task.cefr}</Kicker>
            </div>
            <Display c={c}>{task.title}</Display>
            <div style={{ fontSize: 14, color: c.ink45, marginTop: 6 }}>{task.title_en}</div>
          </div>

          {task.situation_en && (
            <Card c={c} tone="sunken" style={{ borderLeft: `3px solid ${c.co}`, padding: 16 }}>
              <Kicker c={c} color={c.coInk} style={{ marginBottom: 8 }}>Situation</Kicker>
              <div style={{ fontFamily: font.body, fontSize: 17, lineHeight: 1.5, color: c.ink }}>{task.situation_en}</div>
              {task.partner && (
                <div style={{ fontSize: 12.5, color: c.ink70, marginTop: 8 }}>
                  You&apos;re talking to <strong>{task.partner.name}</strong>.
                </div>
              )}
            </Card>
          )}

          {task.tip_en && (
            <Card c={c} style={{ padding: 16 }}>
              <Kicker c={c} style={{ marginBottom: 8 }}>{task.kind === "sound" ? "How to make the sound" : "Good to know"}</Kicker>
              <div style={{ fontSize: 14.5, lineHeight: 1.6, color: c.ink }}>{rich(task.tip_en)}</div>
            </Card>
          )}

          {isRoleplay && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <Kicker c={c}>Your lines</Kicker>
              <Segmented
                c={c}
                label="Role-play mode"
                value={mode}
                onChange={setMode}
                options={[
                  { value: "read", label: "Read along" },
                  { value: "memory", label: "From memory" },
                ]}
              />
              <div style={{ fontSize: 12.5, color: c.ink45 }}>
                {mode === "read"
                  ? "Your Dutch line is shown. Read it out with good pronunciation."
                  : "You only see an English cue. Say the Dutch line yourself, then compare."}
              </div>
            </div>
          )}


          <button type="button" onClick={begin} style={primaryButton(c)}>
            Start · {spoken.length} {isRoleplay ? "lines" : "to say"}
          </button>
        </div>
      </Screen>
    );
  }

  /* ═══ Saving ═══ */
  if (phase === "saving") {
    return (
      <Screen immersive>
        <GlassHeader c={c} title={task.title} />
        <div style={{ padding: 40, textAlign: "center", color: c.ink45, fontSize: 14 }}>Saving…</div>
      </Screen>
    );
  }

  /* ═══ Review ═══ */
  if (phase === "review" && summary) {
    const s = stars(summary.score);
    const tone = summary.score === null ? { fg: c.co, bg: c.coSoft } : scoreTone(c, summary.score);
    const weakWords = Array.from(
      new Map(
        spoken
          .flatMap((i) => {
            const o = outcomes[i.id];
            return o && o.scored ? o.result.words : [];
          })
          .filter((w) => w.errorType !== "Insertion" && w.accuracy < 60)
          .map((w) => [w.word, w] as const),
      ).values(),
    ).slice(0, 10);

    return (
      <Screen immersive>
        <GlassHeader c={c} back="/speaking" closeIcon title={task.title} />
        <div style={{ padding: "18px 20px calc(var(--app-safe-bottom, 0px) + 20px)", display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="fm-rise" style={{ background: tone.bg, borderRadius: 22, padding: 22 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              {summary.score !== null ? (
                <ScoreRing c={c} score={summary.score} size={76} />
              ) : (
                <span style={{ width: 76, height: 76, borderRadius: 9999, background: c.co, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                  <span className="mso mso-fill" style={{ fontSize: 34, color: "#fff" }}>hearing</span>
                </span>
              )}
              <div>
                <Kicker c={c} color={tone.fg}>{summary.score === null ? "Practised by ear" : "Pronunciation"}</Kicker>
                <Display c={c} style={{ fontSize: 28, marginTop: 4 }}>
                  {summary.score === null ? "Goed bezig!" : s === 3 ? "Uitstekend!" : s === 2 ? "Heel goed!" : s === 1 ? "Goed zo!" : "Blijf oefenen!"}
                </Display>
                {summary.score !== null && (
                  <div style={{ marginTop: 6, fontSize: 20, letterSpacing: 2, color: c.or }} aria-label={`${s} of 3 stars`}>
                    {"★".repeat(s)}<span style={{ color: c.ink25 }}>{"★".repeat(3 - s)}</span>
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
              {summary.saved ? (
                <Chip fg={c.or} bg={c.card}>+{summary.xp} XP</Chip>
              ) : (
                <Chip fg={c.rd} bg={c.card}>Not saved</Chip>
              )}
              <Chip fg={c.ink70} bg={c.card}>{spoken.length} {isRoleplay ? "lines" : "items"}</Chip>
            </div>
          </div>

          {weakWords.length > 0 && (
            <Card c={c} style={{ padding: 16 }}>
              <Kicker c={c} style={{ marginBottom: 10 }}>Words to work on</Kicker>
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                {weakWords.map((w) => (
                  <Chip key={w.word} fg={c.rd} bg={c.rdSoft} style={{ fontFamily: font.body, fontSize: 15, fontWeight: 400 }}>
                    {w.word}
                  </Chip>
                ))}
              </div>
            </Card>
          )}

          <Card c={c} style={{ overflow: "hidden" }}>
            {spoken.map((item, idx) => {
              const o = outcomes[item.id];
              return (
                <div
                  key={item.id}
                  style={{
                    padding: "13px 16px", display: "flex", gap: 12, alignItems: "center",
                    borderBottom: idx === spoken.length - 1 ? "none" : `1px solid ${c.line2}`,
                  }}
                >
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontFamily: font.body, fontSize: 16.5, color: c.ink }}>{item.text_nl}</span>
                    <span style={{ display: "block", fontSize: 12, color: c.ink45, marginTop: 2 }}>{item.text_en}</span>
                  </span>
                  {o?.scored ? (
                    <Chip fg={scoreTone(c, o.result.pron).fg} bg={scoreTone(c, o.result.pron).bg}>{o.result.pron}</Chip>
                  ) : o ? (
                    <Chip fg={c.ink70} bg={c.sunk}>by ear</Chip>
                  ) : (
                    <Chip fg={c.ink45} bg={c.sunk}>—</Chip>
                  )}
                </div>
              );
            })}
          </Card>

          <div style={{ display: "flex", gap: 9 }}>
            <button type="button" onClick={() => setPhase("intro")} style={secondaryButton(c)}>
              Practise again
            </button>
            <Link
              href={nextTaskId ? `/speaking/${nextTaskId}` : "/speaking"}
              style={{ ...primaryButton(c, { compact: true }), display: "block", textAlign: "center", textDecoration: "none" }}
            >
              {nextTaskId ? "Next" : "Done"}
            </Link>
          </div>
        </div>
      </Screen>
    );
  }

  /* ═══ Practice: sound / phrase drills ═══ */
  if (!isRoleplay) {
    const item = spoken[cursor];
    if (!item) return null;
    const last = cursor === spoken.length - 1;
    return (
      <Screen immersive>
        <GlassHeader
          c={c}
          back="/speaking"
          closeIcon
          center={<ProgressBar c={c} pct={(cursor / spoken.length) * 100} />}
          trailing={<span style={{ fontSize: 11.5, fontWeight: 600, color: c.ink45, flex: "none" }}>{cursor + 1}/{spoken.length}</span>}
        />
        <div key={item.id} className="fm-fade-up" style={{ padding: "26px 20px calc(var(--app-safe-bottom, 0px) + 20px)", display: "flex", flexDirection: "column", gap: 16 }}>
          <Kicker c={c} style={{ textAlign: "center" }}>Listen, then say it</Kicker>
          {item.note_en && <NoteLine c={c}>{item.note_en}</NoteLine>}
          <PronunciationRecorder
            key={item.id}
            c={c}
            referenceText={item.text_nl}
            translation={item.text_en}
            audioUrl={item.audio_url}
            audioSlowUrl={item.audio_slow_url}
            azureEnabled={azureEnabled}
            autoPlay
            continueLabel={last ? "Finish" : "Next"}
            onDone={(o) => {
              recordOutcome(item.id, o);
              if (last) {
                void finish();
              } else {
                cursorRef.current = cursor + 1;
                setCursor(cursor + 1);
              }
            }}
          />
        </div>
      </Screen>
    );
  }

  /* ═══ Practice: role-play ═══ */
  const current = items[cursor];
  const doneSpoken = spoken.filter((i) => outcomes[i.id]).length;
  return (
    <Screen immersive>
      <GlassHeader
        c={c}
        back="/speaking"
        closeIcon
        center={<ProgressBar c={c} pct={(cursor / items.length) * 100} />}
        trailing={<span style={{ fontSize: 11.5, fontWeight: 600, color: c.ink45, flex: "none" }}>{doneSpoken}/{spoken.length}</span>}
      />
      <div style={{ padding: "18px 20px calc(var(--app-safe-bottom, 0px) + 20px)", display: "flex", flexDirection: "column", gap: 10 }}>
        {/* Conversation so far */}
        {items.slice(0, cursor).map((it) => (
          <Bubble key={it.id} c={c} item={it} outcome={outcomes[it.id]} partnerName={task.partner?.name} onReplay={() => playPartner(it, null)} />
        ))}

        {current && current.role === "partner" && (
          <div className="fm-fade-up" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Bubble c={c} item={current} partnerName={task.partner?.name} speaking={partnerPlaying} onReplay={() => playPartner(current, cursor)} />
            {current.note_en && <NoteLine c={c}>{current.note_en}</NoteLine>}
            {!partnerPlaying && (
              <button type="button" onClick={() => advanceRoleplay(cursor)} style={secondaryButton(c, { compact: true })}>
                Continue
              </button>
            )}
          </div>
        )}

        {current && current.role !== "partner" && (
          <Card key={current.id} c={c} className="fm-fade-up" style={{ padding: "18px 16px", marginTop: 6, borderColor: c.co }}>
            <Kicker c={c} color={c.co} style={{ marginBottom: 6 }}>Your turn</Kicker>
            {current.cue_en && (
              <div style={{ fontSize: 14, color: c.ink70, marginBottom: 14 }}>{current.cue_en}</div>
            )}
            {current.note_en && <NoteLine c={c}>{current.note_en}</NoteLine>}
            <PronunciationRecorder
              key={current.id}
              c={c}
              referenceText={current.text_nl}
              translation={current.text_en}
              audioUrl={current.audio_url}
              audioSlowUrl={current.audio_slow_url}
              azureEnabled={azureEnabled}
              hideText={mode === "memory"}
              miscue={mode === "memory"}
              minScore={ROLEPLAY_MIN_SCORE}
              continueLabel={cursor === items.length - 1 ? "Finish" : "Continue"}
              onDone={(o) => {
                recordOutcome(current.id, o);
                advanceRoleplay(cursor);
              }}
            />
          </Card>
        )}
      </div>
    </Screen>
  );
}

/* ── pieces ── */

function NoteLine({ c, children }: { c: Palette; children: ReactNode }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12.5, lineHeight: 1.45, color: c.orInk, background: c.orSoft, borderRadius: 12, padding: "9px 12px", marginBottom: 6 }}>
      <span className="mso" style={{ fontSize: 16, flex: "none", marginTop: 1 }}>lightbulb</span>
      <span>{children}</span>
    </div>
  );
}

function Bubble({
  c, item, outcome, partnerName, speaking, onReplay,
}: {
  c: Palette;
  item: SpeakingItem;
  outcome?: ItemOutcome;
  partnerName?: string;
  speaking?: boolean;
  onReplay: () => void;
}) {
  const mine = item.role !== "partner";
  const tone = outcome?.scored ? scoreTone(c, outcome.result.pron) : null;
  return (
    <div style={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start" }}>
      <div
        style={{
          maxWidth: "84%",
          background: mine ? c.coSoft : c.card,
          border: `1px solid ${mine ? "transparent" : c.line2}`,
          borderRadius: mine ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
          padding: "10px 13px",
        }}
      >
        {!mine && partnerName && (
          <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", color: c.ink45, marginBottom: 3 }}>
            {partnerName}
          </div>
        )}
        <div style={{ fontFamily: font.body, fontSize: 17, lineHeight: 1.35, color: c.ink }}>{item.text_nl}</div>
        <div style={{ fontSize: 12, color: c.ink45, marginTop: 3 }}>{item.text_en}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, justifyContent: mine ? "flex-end" : "flex-start" }}>
          {!mine && (
            <button
              type="button"
              onClick={onReplay}
              aria-label="Play again"
              style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer", color: speaking ? c.co : c.ink45 }}
            >
              <span className="mso mso-fill" style={{ fontSize: 18 }}>{speaking ? "graphic_eq" : "replay"}</span>
            </button>
          )}
          {tone && outcome?.scored && (
            <Chip fg={tone.fg} bg={c.card} style={{ fontSize: 11, padding: "3px 8px" }}>{outcome.result.pron}</Chip>
          )}
          {outcome && !outcome.scored && (
            <Chip fg={c.ink70} bg={c.card} style={{ fontSize: 11, padding: "3px 8px" }}>by ear</Chip>
          )}
        </div>
      </div>
    </div>
  );
}
