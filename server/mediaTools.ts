import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { GoogleGenAI } from "@google/genai";

const execFileAsync = promisify(execFile);

const IDENTIFY_MODEL = "gemini-helium";

function makeTempDir(prefix: string): string {
  const dir = path.join(os.tmpdir(), `${prefix}-${crypto.randomUUID()}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function removeTempDirSafe(dir: string): void {
  try {
    if (dir && dir.startsWith(os.tmpdir())) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch {
    // Ignore cleanup errors
  }
}

async function getVideoDurationSec(filePath: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        filePath,
      ],
      { timeout: 10_000 }
    );
    const num = Number(stdout.trim());
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

export interface ExtractedClipFeatures {
  frames: Array<{ mimeType: string; base64: string }>;
  audio?: { mimeType: string; base64: string };
  cleanup: () => void;
}

export async function extractVideoKeyframesAndAudio(
  videoPath: string
): Promise<ExtractedClipFeatures> {
  const tmpDir = makeTempDir("cinerova-clip");
  const frames: Array<{ mimeType: string; base64: string }> = [];
  let audio: { mimeType: string; base64: string } | undefined;

  const duration = await getVideoDurationSec(videoPath);
  const timestamps =
    duration > 2
      ? [0.15, 0.4, 0.65, 0.85].map((r) => Math.max(0.2, Math.min(duration - 0.2, duration * r)))
      : [0.5];

  for (let i = 0; i < timestamps.length; i++) {
    const outFrame = path.join(tmpDir, `frame_${i}.jpg`);
    try {
      await execFileAsync(
        "ffmpeg",
        [
          "-y",
          "-ss",
          timestamps[i].toFixed(2),
          "-i",
          videoPath,
          "-frames:v",
          "1",
          "-vf",
          "scale='min(1024,iw)':-2",
          "-q:v",
          "4",
          outFrame,
        ],
        { timeout: 12_000 }
      );
      if (fs.existsSync(outFrame)) {
        const buf = fs.readFileSync(outFrame);
        if (buf.byteLength > 0 && buf.byteLength < 3 * 1024 * 1024) {
          frames.push({ mimeType: "image/jpeg", base64: buf.toString("base64") });
        }
      }
    } catch {
      // skip failed frame
    }
  }

  // Extract up to 18 seconds of mono mp3 audio for dialogue/OST matching
  const outAudio = path.join(tmpDir, "clip_audio.mp3");
  try {
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-i",
        videoPath,
        "-t",
        "18",
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-b:a",
        "48k",
        outAudio,
      ],
      { timeout: 15_000 }
    );
    if (fs.existsSync(outAudio)) {
      const buf = fs.readFileSync(outAudio);
      if (buf.byteLength > 1000 && buf.byteLength < 2 * 1024 * 1024) {
        audio = { mimeType: "audio/mpeg", base64: buf.toString("base64") };
      }
    }
  } catch {
    // clip might have no audio stream
  }

  return {
    frames,
    audio,
    cleanup: () => removeTempDirSafe(tmpDir),
  };
}

export interface MediaIdentificationResult {
  ok: true;
  kind: "movie" | "unknown";
  movieTitle?: string;
  originalTitle?: string;
  year?: string;
  genre?: string;
  confidence: "yuqori" | "o‘rta" | "past";
  explanation: string;
  sources: Array<{ title?: string; url: string }>;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

export async function identifyMediaWithGemini(params: {
  images?: Array<{ mimeType: string; base64: string }>;
  audio?: { mimeType: string; base64: string };
  captionHint?: string;
}): Promise<MediaIdentificationResult | { ok: false; error: string }> {
  const ai = getAiClient();
  if (!ai) {
    return {
      ok: false,
      error: "AI aniqlash xizmati hozircha sozlanmagan (GEMINI_API_KEY topilmadi).",
    };
  }

  const inputBlocks: Array<Record<string, unknown>> = [];
  for (const img of params.images || []) {
    inputBlocks.push({
      type: "image",
      mime_type: img.mimeType || "image/jpeg",
      data: img.base64,
    });
  }
  if (params.audio) {
    inputBlocks.push({
      type: "audio",
      mime_type: params.audio.mimeType || "audio/mpeg",
      data: params.audio.base64,
    });
  }
  if (inputBlocks.length === 0) {
    return { ok: false, error: "Tahlil qilish uchun rasm yoki video parça topilmadi." };
  }

  const instructionLines = [
    "Sen kino va seriallarni aniqlaydigan ekspert tizimsan. Yuborilgan kadr(lar) va/yoki audio parchani sinchkovlik bilan tahlil qil (aktyorlar, sahna, kostyum, muhit, subtitr, logo, dialog).",
    "Google Search vositasidan foydalanib, aniq film yoki serial nomini tasdiqla!",
    params.captionHint ? `Foydalanuvchi izohi: ${params.captionHint}` : "",
    "MUHIM: Faqat quyidagi JSON formatida javob ber (ortiqcha matn va markdown kod blokisiz):",
    JSON.stringify({
      kind: "movie | unknown",
      movieTitle: "O‘zbekcha yoki mashhur nomi (bo‘lmasa bo‘sh string)",
      originalTitle: "Original inglizcha/asl nomi (bo‘lmasa bo‘sh string)",
      year: "Chiqarilgan yili (bo‘lmasa bo‘sh string)",
      genre: "Janri (bo‘lmasa bo‘sh string)",
      confidence: "yuqori | o‘rta | past",
      explanation: "Qisqa tushuntirish Yangi tahrirdagi o‘zbek tilida (Ö, Ğ, Ş, Ç, ’) — 2-3 jumla.",
    }),
  ].filter(Boolean);

  inputBlocks.push({
    type: "text",
    text: instructionLines.join("\n\n"),
  });

  try {
    const interaction = await ai.interactions.create({
      model: IDENTIFY_MODEL,
      input: inputBlocks as never,
      tools: [{ type: "google_search" }],
      store: false,
    });

    const rawText = (interaction.output_text || "").trim();
    const sources: Array<{ title?: string; url: string }> = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === "model_output") {
        for (const block of step.content ?? []) {
          if (block.type === "text") {
            for (const ann of block.annotations ?? []) {
              if (ann.type === "url_citation" && ann.url) {
                if (!sources.some((s) => s.url === ann.url)) {
                  sources.push({ url: ann.url, title: ann.title });
                }
              }
            }
          }
        }
      }
    }

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]) as Partial<MediaIdentificationResult>;
        const conf =
          parsed.confidence === "yuqori" || parsed.confidence === "past"
            ? parsed.confidence
            : "o‘rta";
        const movieTitle = (parsed.movieTitle || "").trim() || undefined;
        const originalTitle = (parsed.originalTitle || "").trim() || undefined;
        return {
          ok: true,
          kind: movieTitle || originalTitle ? "movie" : "unknown",
          movieTitle,
          originalTitle,
          year: (parsed.year || "").trim() || undefined,
          genre: (parsed.genre || "").trim() || undefined,
          confidence: conf,
          explanation:
            (parsed.explanation || "").trim() ||
            "Yuborilgan parça asosida tahlil qilindi.",
          sources: sources.slice(0, 3),
        };
      } catch {
        // Fallback below using raw text
      }
    }

    return {
      ok: true,
      kind: "unknown",
      confidence: "o‘rta",
      explanation:
        rawText.slice(0, 600) ||
        "Aniq ma’lumot topilmadi. Boshqa kadr yoki tiniqroq parça yuboring.",
      sources: sources.slice(0, 3),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "AI tahlil qilishda xatolik yuz berdi.",
    };
  }
}

export async function downloadRemoteFileToDisk(
  url: string,
  destPath: string,
  maxBytes = 19.5 * 1024 * 1024
): Promise<{ ok: true; sizeBytes: number } | { ok: false; error: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok || !resp.body) {
      return { ok: false, error: "Faylni Telegram serveridan olib bo‘lmadi." };
    }
    const len = Number(resp.headers.get("content-length") || 0);
    if (len > maxBytes) {
      return {
        ok: false,
        error: "Video parça 20 MB dan katta. Kiçikroq parça (15–30 soniya) yuboring.",
      };
    }
    const out = fs.createWriteStream(destPath);
    let total = 0;
    const reader = resp.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        out.destroy();
        fs.rmSync(destPath, { force: true });
        return {
          ok: false,
          error: "Video parça 20 MB dan katta. Qisqaroq parça yuboring.",
        };
      }
      out.write(Buffer.from(value));
    }
    await new Promise<void>((resolve, reject) => {
      out.end(() => resolve());
      out.on("error", reject);
    });
    return { ok: true, sizeBytes: total };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Fayl yuklab olishda xatolik.",
    };
  } finally {
    clearTimeout(timer);
  }
}
