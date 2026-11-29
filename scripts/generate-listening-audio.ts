/**
 * Generates Dutch audio for listening_tasks via Google Cloud TTS, uploads to
 * Supabase Storage, writes audio_url + audio_duration_seconds back to the row.
 *
 * Run: pnpm generate:listening-audio            # only rows with audio_url IS NULL
 *      pnpm generate:listening-audio -- --force # regenerate everything
 *
 * Env:
 *   GOOGLE_APPLICATION_CREDENTIALS=./gcp-key.json
 *   NEXT_PUBLIC_SUPABASE_URL=...
 *   SUPABASE_SERVICE_ROLE_KEY=...  (NEVER expose this to the app)
 *
 * Dialogues: each turn synthesized separately; MP3 buffers concatenated with
 * ffmpeg (stream copy) to preserve per-speaker voice + pacing. Install ffmpeg
 * on the host (brew install ffmpeg). Short silences between turns come from a
 * generated silent MP3 (`pauseAfterMs`). TTS + ffmpeg helpers live in
 * scripts/lib/tts.ts, shared with generate-speaking-audio.ts.
 */

import { createClient } from "@supabase/supabase-js";
import { synthesize, silenceMp3, concatMp3s, probeDuration } from "./lib/tts";

type VoiceTurn = {
  speaker: string;
  voice: string;
  text: string;
  speakingRate?: number;
  pitch?: number;
  pauseAfterMs?: number;
};
type VoiceConfig =
  | { mode: "single"; voice: string; speakingRate?: number; pitch?: number }
  | { mode: "dialogue"; turns: VoiceTurn[] };

const FORCE = process.argv.includes("--force");
const BUCKET = "listening-audio";
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false },
});

async function buildDialogue(turns: VoiceTurn[]): Promise<{ buffer: Buffer; chars: number }> {
  const parts: Buffer[] = [];
  let chars = 0;
  for (const turn of turns) {
    chars += turn.text.length;
    const buf = await synthesize(turn.text, turn.voice, turn.speakingRate ?? 0.9, turn.pitch ?? 0);
    parts.push(buf);
    if (turn.pauseAfterMs && turn.pauseAfterMs > 0) {
      parts.push(await silenceMp3(turn.pauseAfterMs));
    }
  }
  return { buffer: await concatMp3s(parts), chars };
}

async function main() {
  let query = supabase.from("listening_tasks").select("id, level, week, voice_config, transcript_nl, audio_url");
  if (!FORCE) query = query.is("audio_url", null);
  const { data, error } = await query;
  if (error) throw error;

  const rows = (data ?? []) as {
    id: number; level: string; week: number; voice_config: VoiceConfig; transcript_nl: string; audio_url: string | null;
  }[];
  console.log(`Found ${rows.length} tasks to process${FORCE ? " (force)" : ""}.`);

  let totalChars = 0;

  for (const row of rows) {
    const cfg = row.voice_config;
    try {
      let audio: { buffer: Buffer; chars: number };
      if (cfg.mode === "single") {
        const buf = await synthesize(row.transcript_nl, cfg.voice, cfg.speakingRate ?? 0.9, cfg.pitch ?? 0);
        audio = { buffer: buf, chars: row.transcript_nl.length };
      } else {
        audio = await buildDialogue(cfg.turns);
      }
      totalChars += audio.chars;

      const duration = await probeDuration(audio.buffer);
      const storagePath = `${row.level}/week-${row.week}/${row.id}.mp3`;

      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, audio.buffer, {
          contentType: "audio/mpeg",
          upsert: true,
          // Audio content is immutable per (level, week, task_id) — long cache
          // keeps repeat plays on the CDN and off our egress allowance.
          cacheControl: "31536000",
        });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
      const publicUrl = pub.publicUrl;

      const { error: updErr } = await supabase
        .from("listening_tasks")
        .update({ audio_url: publicUrl, audio_duration_seconds: duration })
        .eq("id", row.id);
      if (updErr) throw updErr;

      console.log(`✓ task ${row.id}  ${duration}s  ${publicUrl}`);
    } catch (e) {
      console.error(`✗ task ${row.id} failed:`, e);
    }
  }

  // ── Mock exam sections ──────────────────────────────────────────────
  let examQuery = supabase
    .from("listening_exam_sections")
    .select("id, exam_id, voice_config, transcript_nl, audio_url");
  if (!FORCE) examQuery = examQuery.is("audio_url", null);
  const { data: examData, error: examErr } = await examQuery;
  if (examErr) throw examErr;

  const examRows = (examData ?? []) as {
    id: number; exam_id: number; voice_config: VoiceConfig; transcript_nl: string; audio_url: string | null;
  }[];
  console.log(`\nFound ${examRows.length} exam section(s) to process${FORCE ? " (force)" : ""}.`);

  // Fetch the parent exam's level so we can store sections under the right prefix.
  const examIds = Array.from(new Set(examRows.map((r) => r.exam_id)));
  const { data: examLevelData } = await supabase
    .from("listening_exams")
    .select("id, level")
    .in("id", examIds);
  const examLevelById = new Map<number, string>(
    (examLevelData ?? []).map((e: { id: number; level: string }) => [e.id, e.level]),
  );

  for (const row of examRows) {
    const cfg = row.voice_config;
    try {
      let audio: { buffer: Buffer; chars: number };
      if (cfg.mode === "single") {
        const buf = await synthesize(row.transcript_nl, cfg.voice, cfg.speakingRate ?? 0.9, cfg.pitch ?? 0);
        audio = { buffer: buf, chars: row.transcript_nl.length };
      } else {
        audio = await buildDialogue(cfg.turns);
      }
      totalChars += audio.chars;

      const duration = await probeDuration(audio.buffer);
      const examLevel = examLevelById.get(row.exam_id) ?? "A2";
      const storagePath = `${examLevel}/exams/exam-${row.exam_id}/section-${row.id}.mp3`;

      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, audio.buffer, { contentType: "audio/mpeg", upsert: true, cacheControl: "31536000" });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
      const publicUrl = pub.publicUrl;

      const { error: updErr } = await supabase
        .from("listening_exam_sections")
        .update({ audio_url: publicUrl, audio_duration_seconds: duration })
        .eq("id", row.id);
      if (updErr) throw updErr;

      console.log(`✓ exam ${row.exam_id} section ${row.id}  ${duration}s`);
    } catch (e) {
      console.error(`✗ exam section ${row.id} failed:`, e);
    }
  }

  console.log(`\nDone. Synthesized ~${totalChars} chars (free tier: 1M WaveNet/month).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
