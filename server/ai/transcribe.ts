import { ENV } from "../_core/env";

const LANG_NAME: Record<string, string> = { en: "English", ml: "Malayalam", hi: "Hindi" };
// ISO 639-3 codes used by scribe_v2.
const ISO3: Record<string, string> = { en: "eng", ml: "mal", hi: "hin" };
const ISO_TO_LANG: Record<string, string> = { en: "en", eng: "en", ml: "ml", mal: "ml", hi: "hi", hin: "hi" };

export type TranscriptionOutcome =
  | { ok: true; text: string; language: string }
  | { ok: false; code: "UNAVAILABLE" | "INVALID" | "FAILED"; error: string };

const SUPPORTED = new Set(["audio/webm", "audio/mp4", "audio/mpeg", "audio/wav", "audio/ogg", "audio/x-m4a", "audio/m4a"]);

/**
 * Transcribe captured speech with the platform speech service.
 * Audio is forwarded once and never stored.
 */
export async function transcribe(audio: Buffer, mimeType: string, lang: string, modelOverride?: string): Promise<TranscriptionOutcome> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
    return { ok: false, code: "UNAVAILABLE", error: "Speech recognition service is not configured" };
  }
  if (!audio.length) return { ok: false, code: "INVALID", error: "The recording was empty" };
  if (audio.length > 12 * 1024 * 1024) return { ok: false, code: "INVALID", error: "The recording is too long" };
  const base = mimeType.split(";")[0].trim();
  if (!SUPPORTED.has(base)) return { ok: false, code: "INVALID", error: "Unsupported audio format" };

  const ext = base.includes("webm") ? "webm" : base.includes("mp4") || base.includes("m4a") ? "m4a" : base.includes("ogg") ? "ogg" : base.includes("wav") ? "wav" : "mp3";
  const models = modelOverride ? [modelOverride] : ["scribe_v2", "whisper-1"];

  for (const model of models) {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio)], { type: base }), `speech.${ext}`);
    form.append("model", model);
    form.append("response_format", "verbose_json");
    if (model === "scribe_v2") {
      // With "auto" the model detects the partner's language itself.
      if (lang !== "auto") form.append("language", ISO3[lang] ?? "eng");
    } else {
      form.append(
        "prompt",
        lang === "auto"
          ? "Transcribe this recording of a person speaking. It may be English, Malayalam or Hindi."
          : `Transcribe this recording of a person speaking. The expected language is ${LANG_NAME[lang] ?? "English"}.`
      );
    }

    try {
      const res = await fetch(`${ENV.forgeApiUrl.replace(/\/+$/, "")}/v1/audio/transcriptions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ENV.forgeApiKey}`, "Accept-Encoding": "identity" },
        body: form,
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        console.warn("[transcribe] failed", model, res.status, detail.slice(0, 200));
        if (res.status === 413) return { ok: false, code: "INVALID", error: "The recording is too large" };
        continue;
      }
      const body = (await res.json()) as { text?: string; language?: string };
      const text = (body.text ?? "").replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/\s+/g, " ").trim();
      if (!text) continue;
      const detected = ISO_TO_LANG[(body.language ?? "").toLowerCase()] ?? (lang === "auto" ? "en" : lang);
      return { ok: true, text, language: detected };
    } catch (error) {
      console.warn("[transcribe] error", model, error instanceof Error ? error.message : error);
    }
  }
  return { ok: false, code: "FAILED", error: "Speech recognition is unavailable right now" };
}
