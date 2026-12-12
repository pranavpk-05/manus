import type { Lang } from "./types";
import { SPEECH_LANG } from "./types";

type Listener = (speaking: boolean) => void;

const listeners = new Set<Listener>();
let speaking = false;
let currentAudio: HTMLAudioElement | null = null;
let abortCurrent: (() => void) | null = null;
let generation = 0;
const audioCache = new Map<string, string>();
let voicesWarmed = false;

function notify(value: boolean) {
  speaking = value;
  listeners.forEach(l => l(value));
}

export function onSpeakingChange(listener: Listener): () => void {
  listeners.add(listener);
  listener(speaking);
  return () => listeners.delete(listener);
}

export function isSpeaking(): boolean {
  return speaking;
}

/** Call from the first user gesture so mobile browsers unlock audio. */
export function primeAudio() {
  try {
    const ctx = new AudioContext();
    void ctx.resume().then(() => ctx.close());
  } catch {
    /* audio context unavailable */
  }
  if (!voicesWarmed && "speechSynthesis" in window) {
    speechSynthesis.getVoices();
    voicesWarmed = true;
  }
}

function browserVoice(lang: Lang): SpeechSynthesisVoice | null {
  if (!("speechSynthesis" in window)) return null;
  const voices = speechSynthesis.getVoices();
  const exact = voices.find(v => v.lang.replace("_", "-").toLowerCase() === SPEECH_LANG[lang].toLowerCase());
  if (exact) return exact;
  const prefix = lang === "en" ? "en" : lang;
  return voices.find(v => v.lang.toLowerCase().startsWith(prefix)) ?? null;
}

function browserSpeak(text: string, lang: Lang, rate: number): Promise<void> {
  return new Promise(resolve => {
    if (!("speechSynthesis" in window)) {
      resolve();
      return;
    }
    speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = SPEECH_LANG[lang];
    utter.rate = Math.max(0.5, Math.min(1.6, rate));
    const voice = browserVoice(lang);
    if (voice) utter.voice = voice;
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    utter.onend = done;
    utter.onerror = done;
    abortCurrent = () => {
      speechSynthesis.cancel();
      done();
    };
    speechSynthesis.speak(utter);
    // Some engines never fire onend for long text.
    window.setTimeout(done, Math.max(4000, text.length * 120));
  });
}

async function serverSpeak(text: string, lang: Lang, rate: number, signal: AbortSignal): Promise<boolean> {
  const key = `${lang}|${rate}|${text}`;
  let url = audioCache.get(key);
  if (!url) {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang }),
        signal,
      });
      if (!res.ok) return false;
      const blob = await res.blob();
      if (!blob.size) return false;
      url = URL.createObjectURL(blob);
      audioCache.set(key, url);
    } catch {
      return false;
    }
  }
  if (signal.aborted) return false;

  return new Promise<boolean>(resolve => {
    const audio = new Audio(url);
    currentAudio = audio;
    audio.playbackRate = Math.max(0.6, Math.min(1.5, rate));
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (currentAudio === audio) currentAudio = null;
      resolve(ok);
    };
    audio.onended = () => done(true);
    audio.onerror = () => done(false);
    const onAbort = () => {
      audio.pause();
      audio.currentTime = 0;
      done(true);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    abortCurrent = () => {
      audio.pause();
      done(true);
    };
    audio.play().catch(() => done(false));
    // Safety net if playback stalls.
    window.setTimeout(() => done(true), Math.max(8000, text.length * 150));
  });
}

export interface SpeakOptions {
  lang: Lang;
  rate?: number;
  preferServer?: boolean;
}

/** Speak text with the best available voice, falling back to the device voice. */
export async function speak(text: string, options: SpeakOptions): Promise<void> {
  const clean = text.trim();
  if (!clean) return;
  // Cancel anything already playing or being fetched before starting this one.
  stopSpeaking();
  const id = ++generation;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 20000);
  notify(true);
  try {
    if (options.preferServer !== false) {
      const ok = await serverSpeak(clean, options.lang, options.rate ?? 1, controller.signal);
      if (ok || controller.signal.aborted || id !== generation) return;
    }
    if (id === generation) await browserSpeak(clean, options.lang, options.rate ?? 1);
  } finally {
    window.clearTimeout(timeout);
    if (id === generation) {
      abortCurrent = null;
      notify(false);
    }
  }
}

export function stopSpeaking() {
  // Invalidate any in-flight fetch or queued fallback.
  generation += 1;
  if (abortCurrent) abortCurrent();
  abortCurrent = null;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  notify(false);
}

export function hasBrowserVoice(lang: Lang): boolean {
  return browserVoice(lang) !== null;
}

/* ------------------------------ Recognition ------------------------------ */

export interface Recorder {
  stop: () => Promise<Blob | null>;
  cancel: () => void;
  startedAt: number;
}

function pickMimeType(): string {
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  for (const type of options) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

export async function startRecording(): Promise<Recorder> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone is not available on this device");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mimeType = pickMimeType();
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = event => {
    if (event.data.size) chunks.push(event.data);
  };
  recorder.start(250);

  const cleanup = () => stream.getTracks().forEach(track => track.stop());

  return {
    startedAt: Date.now(),
    stop: () =>
      new Promise<Blob | null>(resolve => {
        if (recorder.state === "inactive") {
          cleanup();
          resolve(null);
          return;
        }
        recorder.onstop = () => {
          cleanup();
          resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
        };
        recorder.stop();
      }),
    cancel: () => {
      try {
        recorder.stop();
      } catch {
        /* already stopped */
      }
      cleanup();
    },
  };
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export interface TranscriptionResult {
  ok: boolean;
  text?: string;
  error?: string;
  lang?: Lang;
}

export async function transcribe(blob: Blob, lang: Lang | "auto"): Promise<TranscriptionResult> {
  try {
    const audio = await blobToBase64(blob);
    const res = await fetch("/api/transcribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audio, mimeType: blob.type || "audio/webm", lang }),
    });
    const body = (await res.json()) as { text?: string; error?: string; language?: string };
    if (!res.ok || !body.text) return { ok: false, error: body.error ?? "No speech was recognised" };
    const detected = body.language === "ml" || body.language === "hi" || body.language === "en" ? body.language : undefined;
    return { ok: true, text: body.text, lang: detected };
  } catch {
    return { ok: false, error: "Speech recognition is unavailable right now" };
  }
}
