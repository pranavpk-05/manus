import { createHash } from "crypto";
import { ENV } from "../_core/env";

export type TtsResult = { audio: Buffer; contentType: string } | { error: string; code: "UNAVAILABLE" | "FAILED" | "BUSY" };

const VOICE_BY_LANGUAGE: Record<string, string> = {
  en: "Kore",
  ml: "Callirrhoe",
  hi: "Aoede",
};

const BCP47: Record<string, string> = { en: "en-IN", ml: "ml-IN", hi: "hi-IN" };

// Small in-memory cache: identical confirmed phrases are synthesized once.
const cache = new Map<string, TtsResult>();
const CACHE_LIMIT = 120;

let enabledCache: { enabled: boolean; checkedAt: number } | null = null;

async function ttsEnabled(): Promise<boolean> {
  if (enabledCache && Date.now() - enabledCache.checkedAt < 10 * 60_000) return enabledCache.enabled;
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) return false;
  try {
    const res = await fetch(`${ENV.forgeApiUrl.replace(/\/+$/, "")}/v1/audio/voices`, {
      headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
    });
    const body = res.ok ? ((await res.json()) as { enabled?: boolean }) : {};
    const enabled = Boolean(body.enabled);
    enabledCache = { enabled, checkedAt: Date.now() };
    return enabled;
  } catch {
    enabledCache = { enabled: false, checkedAt: Date.now() };
    return false;
  }
}

function putCache(key: string, value: TtsResult) {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, value);
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export async function synthesize(text: string, lang: string): Promise<TtsResult> {
  const clean = text.trim().slice(0, 500);
  if (!clean) return { error: "Empty text", code: "FAILED" };
  const language = BCP47[lang] ?? BCP47.en;
  const voice = VOICE_BY_LANGUAGE[lang] ?? VOICE_BY_LANGUAGE.en;
  const key = createHash("sha256").update(`${voice}|${language}|${clean}`).digest("hex");
  const cached = cache.get(key);
  if (cached) return cached;

  if (!(await ttsEnabled())) return { error: "Speech service is not enabled", code: "UNAVAILABLE" };

  const base = ENV.forgeApiUrl.replace(/\/+$/, "");
  try {
    const createRes = await fetch(`${base}/v1/audio/speech/tasks`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ENV.forgeApiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": key.slice(0, 64),
      },
      body: JSON.stringify({ text: clean, voice, language, style: "clear, warm, unhurried" }),
    });
    if (createRes.status === 429) return { error: "Speech service busy", code: "BUSY" };
    if (!createRes.ok) {
      const detail = await createRes.text().catch(() => "");
      console.warn("[tts] create failed", createRes.status, detail.slice(0, 200));
      return { error: "Speech generation failed", code: "FAILED" };
    }
    const created = (await createRes.json()) as { id: string };
    if (!created.id) return { error: "Speech task missing", code: "FAILED" };

    let audioPath: string | null = null;
    for (let i = 0; i < 18; i++) {
      await sleep(i < 4 ? 700 : 1300);
      const statusRes = await fetch(`${base}/v1/audio/speech/tasks/${created.id}`, {
        headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
      });
      if (!statusRes.ok) continue;
      const task = (await statusRes.json()) as { status: string; audio_path?: string };
      if (task.status === "succeeded" && task.audio_path) {
        audioPath = task.audio_path;
        break;
      }
      if (task.status === "failed") return { error: "Speech generation failed", code: "FAILED" };
      if (task.status === "unknown") break;
    }
    if (!audioPath) return { error: "Speech generation timed out", code: "FAILED" };

    const audioRes = await fetch(audioPath.startsWith("http") ? audioPath : `${base}/${audioPath.replace(/^\/+/, "")}`, {
      headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
    });
    if (!audioRes.ok) return { error: "Speech download failed", code: "FAILED" };
    const result: TtsResult = {
      audio: Buffer.from(await audioRes.arrayBuffer()),
      contentType: audioRes.headers.get("content-type") || "audio/wav",
    };
    putCache(key, result);
    return result;
  } catch (error) {
    console.warn("[tts] error", error instanceof Error ? error.message : error);
    return { error: "Speech service error", code: "FAILED" };
  }
}

export async function ttsStatus(): Promise<boolean> {
  return ttsEnabled();
}
