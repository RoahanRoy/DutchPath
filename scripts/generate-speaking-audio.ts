/**
 * Generates native-speaker audio for speaking_items via Google Cloud TTS
 * (Chirp3-HD), at two speeds — normal and slow — uploads both to the public
 * `speaking-audio` bucket, and writes audio_url / audio_slow_url back.
 *
 * Run:
 *   GOOGLE_APPLICATION_CREDENTIALS=./gcp-key.json \
 *     node --env-file=.env.local --import tsx scripts/generate-speaking-audio.ts [--force]
 *
 * Without --force only rows whose audio_url IS NULL are processed.
 *
 * Voice per row: the item's own `voice` if set; else a role-play partner line
 * uses the task's `partner.voice`; everything else uses MODEL_VOICE (or
 * ALT_MODEL_VOICE for a learner line when the partner already uses MODEL_VOICE).
 */

import { createClient } from "@supabase/supabase-js";
import { synthesize } from "./lib/tts";

const FORCE = process.argv.includes("--force");
const BUCKET = "speaking-audio";
const MODEL_VOICE = "nl-NL-Chirp3-HD-Kore";
const ALT_MODEL_VOICE = "nl-NL-Chirp3-HD-Leda";
const NORMAL_RATE = 0.95;
const SLOW_RATE = 0.7;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SERVICE_ROLE) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });

type Row = {
  id: number;
  task_id: number;
  role: "model" | "partner" | "user";
  text_nl: string;
  voice: string | null;
  audio_url: string | null;
  task: { unit: number; partner: { voice?: string } | null } | null;
};

async function upload(storagePath: string, buf: Buffer): Promise<string> {
  const { error } = await supabase.storage.from(BUCKET).upload(storagePath, buf, {
    contentType: "audio/mpeg",
    upsert: true,
    // Immutable per item id — a re-generation (--force) overwrites in place,
    // and the 1-year cache keeps repeat plays on the CDN.
    cacheControl: "31536000",
  });
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(storagePath).data.publicUrl;
}

async function main() {
  let query = supabase
    .from("speaking_items")
    .select("id, task_id, role, text_nl, voice, audio_url, task:speaking_tasks(unit, partner)")
    .order("task_id")
    .order("position");
  if (!FORCE) query = query.is("audio_url", null);
  const { data, error } = await query;
  if (error) throw error;

  const rows = (data ?? []) as unknown as Row[];
  console.log(`Found ${rows.length} item(s) to process${FORCE ? " (force)" : ""}.`);

  let chars = 0;
  for (const row of rows) {
    const partnerVoice = row.task?.partner?.voice;
    const voice =
      row.voice ??
      (row.role === "partner" ? partnerVoice : undefined) ??
      // The learner's model line in a role-play must not sound like the
      // partner they're answering.
      (row.role === "user" && partnerVoice === MODEL_VOICE ? ALT_MODEL_VOICE : MODEL_VOICE);
    const unit = row.task?.unit ?? 0;
    try {
      const [normal, slow] = await Promise.all([
        synthesize(row.text_nl, voice, NORMAL_RATE),
        synthesize(row.text_nl, voice, SLOW_RATE),
      ]);
      chars += row.text_nl.length * 2;

      const base = `u${unit}/t${row.task_id}/${row.id}`;
      const [audioUrl, slowUrl] = await Promise.all([
        upload(`${base}.mp3`, normal),
        upload(`${base}-slow.mp3`, slow),
      ]);

      const { error: updErr } = await supabase
        .from("speaking_items")
        .update({ audio_url: audioUrl, audio_slow_url: slowUrl })
        .eq("id", row.id);
      if (updErr) throw updErr;

      console.log(`✓ item ${row.id}  ${voice.replace("nl-NL-Chirp3-HD-", "")}  "${row.text_nl.slice(0, 40)}"`);
    } catch (e) {
      console.error(`✗ item ${row.id} failed:`, e);
    }
  }

  console.log(`\nDone. Synthesized ~${chars} chars.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
