import { invokeLLM, listLLMModels, type Message, type ResponseFormat } from "../_core/llm";

type ModelInfo = { id: string };

let catalogPromise: Promise<string[] | null> | null = null;

/** Load the project's callable model IDs once; failures degrade to defaults. */
export async function availableModels(): Promise<string[] | null> {
  if (!catalogPromise) {
    catalogPromise = listLLMModels()
      .then(res => (res.data ?? []).map((m: ModelInfo) => m.id))
      .catch(() => {
        catalogPromise = null;
        return null;
      });
  }
  return catalogPromise;
}

const TEXT_PREFERENCES = ["gemini-3.8-flash", "gpt-6-luna", "gpt-5-nano", "gpt-6-sol", "gemini-3-flash-preview"];
const VISION_PREFERENCES = ["gemini-3-flash-preview", "gemini-3.8-flash", "gpt-6-sol"];

/** Choose a supported model, preferring fast instruction-following models. */
export async function pickModel(kind: "text" | "vision"): Promise<string | undefined> {
  const list = await availableModels();
  const prefs = kind === "vision" ? VISION_PREFERENCES : TEXT_PREFERENCES;
  if (!list) return prefs[0];
  for (const id of prefs) if (list.includes(id)) return id;
  return list[0];
}

export type JsonPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string; detail?: "auto" | "low" | "high" } };

export type JsonCompletionOptions = {
  system: string;
  content: string | JsonPart[];
  schemaName: string;
  schema: Record<string, unknown>;
  kind?: "text" | "vision";
  maxTokens?: number;
  /** Hard ceiling for the whole structured completion, including fallback attempt. */
  timeoutMs?: number;
};

function extractJson(raw: string): string {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  if (!text.startsWith("{") && !text.startsWith("[")) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) text = text.slice(start, end + 1);
  }
  return text;
}

/**
 * Structured completion with one retry on a different strategy.
 * Returns parsed JSON or null so callers can fall back gracefully.
 */
export async function completeJson<T>(options: JsonCompletionOptions): Promise<T | null> {
  const deadline = Date.now() + (options.timeoutMs ?? 45_000);
  const model = await pickModel(options.kind ?? "text");
  const messages: Message[] = [
    { role: "system", content: options.system },
    { role: "user", content: options.content as Message["content"] },
  ];
  const responseFormat: ResponseFormat = {
    type: "json_schema",
    json_schema: { name: options.schemaName, strict: true, schema: options.schema },
  };

  const attempts: Array<{ model?: string; format?: ResponseFormat }> = [
    { model, format: responseFormat },
    { model, format: undefined },
  ];

  for (const attempt of attempts) {
    const remaining = deadline - Date.now();
    // Leave the fallback strategy a real chance to run instead of starting a
    // request that would be aborted almost immediately.
    if (remaining < 2_000) break;
    try {
      const res = await invokeLLM({
        model: attempt.model,
        messages,
        maxTokens: options.maxTokens ?? 2200,
        // Short interactive tasks do not need long deliberation. Keeping the
        // effort low is the difference between a few seconds and a timeout.
        reasoning: { effort: "low" },
        timeoutMs: remaining,
        retries: 0,
        ...(attempt.format ? { response_format: attempt.format } : {}),
      });
      const raw = res.choices?.[0]?.message?.content;
      const text = typeof raw === "string" ? raw : "";
      if (!text.trim()) continue;
      return JSON.parse(extractJson(text)) as T;
    } catch (error) {
      console.warn("[ai] completion attempt failed:", error instanceof Error ? error.message : error);
    }
  }
  return null;
}

export async function completeText(system: string, content: string, maxTokens = 600): Promise<string | null> {
  try {
    const model = await pickModel("text");
    const res = await invokeLLM({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content },
      ],
      maxTokens,
    });
    const raw = res.choices?.[0]?.message?.content;
    return typeof raw === "string" && raw.trim() ? raw.trim() : null;
  } catch (error) {
    console.warn("[ai] text completion failed:", error instanceof Error ? error.message : error);
    return null;
  }
}
