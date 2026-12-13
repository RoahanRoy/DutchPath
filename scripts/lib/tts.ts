/**
 * Shared Google Cloud TTS + ffmpeg helpers for the offline audio scripts
 * (generate-listening-audio.ts, generate-speaking-audio.ts).
 *
 * Chirp3-HD voices reject SSML and the `pitch` parameter, and prefer no
 * explicit sampleRateHertz — `synthesize` strips SSML and drops pitch for them.
 * Keep that behaviour: CLAUDE.md requires Chirp3-HD for all new audio.
 *
 * Env: GOOGLE_APPLICATION_CREDENTIALS=./gcp-key.json. ffmpeg/ffprobe must be
 * on the host (brew install ffmpeg); Homebrew paths are discovered here, or set
 * FFMPEG_PATH / FFPROBE_PATH.
 */

import textToSpeech, { protos } from "@google-cloud/text-to-speech";
import ffmpeg from "fluent-ffmpeg";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { existsSync } from "node:fs";

// Ensure fluent-ffmpeg finds the binaries even when Node's PATH lacks
// Homebrew (e.g. launched from GUI or non-login shells).
const FFMPEG_CANDIDATES = ["/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/usr/bin/ffmpeg"];
const FFPROBE_CANDIDATES = ["/opt/homebrew/bin/ffprobe", "/usr/local/bin/ffprobe", "/usr/bin/ffprobe"];
const ffmpegPath = process.env.FFMPEG_PATH ?? FFMPEG_CANDIDATES.find((p) => existsSync(p));
const ffprobePath = process.env.FFPROBE_PATH ?? FFPROBE_CANDIDATES.find((p) => existsSync(p));
if (ffmpegPath) ffmpeg.setFfmpegPath(ffmpegPath);
if (ffprobePath) ffmpeg.setFfprobePath(ffprobePath);

let client: InstanceType<typeof textToSpeech.TextToSpeechClient> | null = null;
function tts() {
  if (!client) client = new textToSpeech.TextToSpeechClient();
  return client;
}

type AudioEncoding = protos.google.cloud.texttospeech.v1.AudioEncoding;
const MP3: AudioEncoding = protos.google.cloud.texttospeech.v1.AudioEncoding.MP3;

export function isChirp3(voice: string): boolean {
  return /Chirp3/i.test(voice);
}

export async function synthesize(text: string, voice: string, rate = 0.9, pitch = 0): Promise<Buffer> {
  const chirp = isChirp3(voice);
  // Chirp3-HD voices reject SSML and `pitch`, and prefer no explicit sampleRateHertz.
  const plainText = chirp ? text.replace(/<speak>|<\/speak>|<break[^/]*\/>/g, "") : text;
  const useSsml = !chirp && text.startsWith("<speak>");
  const [response] = await tts().synthesizeSpeech({
    input: useSsml ? { ssml: text } : { text: plainText },
    // The language is the voice name's prefix: "es-ES-Chirp3-HD-Kore" → "es-ES".
    voice: { languageCode: voice.split("-").slice(0, 2).join("-"), name: voice },
    audioConfig: chirp
      ? { audioEncoding: MP3, speakingRate: rate }
      : { audioEncoding: MP3, speakingRate: rate, pitch, sampleRateHertz: 24000 },
  });
  if (!response.audioContent) throw new Error("No audio returned");
  return Buffer.from(response.audioContent as Uint8Array);
}

export async function silenceMp3(ms: number): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), "dp-sil-"));
  try {
    const out = path.join(dir, "sil.mp3");
    await new Promise<void>((resolve, reject) => {
      ffmpeg()
        .input("/dev/zero")
        .inputOptions(["-f", "s16le", "-ar", "24000", "-ac", "1", "-t", (ms / 1000).toString()])
        .outputOptions(["-c:a", "libmp3lame", "-b:a", "64k"])
        .output(out)
        .on("end", () => resolve())
        .on("error", reject)
        .run();
    });
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function concatMp3s(buffers: Buffer[]): Promise<Buffer> {
  if (buffers.length === 1) return buffers[0];
  const dir = await mkdtemp(path.join(tmpdir(), "dp-tts-"));
  try {
    const paths: string[] = [];
    for (let i = 0; i < buffers.length; i++) {
      const p = path.join(dir, `${i}.mp3`);
      await writeFile(p, buffers[i]);
      paths.push(p);
    }
    const listFile = path.join(dir, "list.txt");
    await writeFile(listFile, paths.map((p) => `file '${p}'`).join("\n"));
    const out = path.join(dir, "out.mp3");
    await new Promise<void>((resolve, reject) => {
      ffmpeg()
        .input(listFile)
        .inputOptions(["-f", "concat", "-safe", "0"])
        .outputOptions(["-c", "copy"])
        .output(out)
        .on("end", () => resolve())
        .on("error", reject)
        .run();
    });
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function probeDuration(buf: Buffer): Promise<number> {
  const dir = await mkdtemp(path.join(tmpdir(), "dp-probe-"));
  try {
    const p = path.join(dir, "in.mp3");
    await writeFile(p, buf);
    const meta = await new Promise<{ format: { duration?: number } }>((resolve, reject) => {
      ffmpeg.ffprobe(p, (err, data) => (err ? reject(err) : resolve(data as { format: { duration?: number } })));
    });
    return Math.round(meta.format.duration ?? 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
