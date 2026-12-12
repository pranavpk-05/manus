import type { Concept, SavedLesson, Settings, UsageEvent } from "./types";
import { DEFAULT_SETTINGS } from "./types";

const DB_NAME = "express";
const DB_VERSION = 1;

type StoreName = "settings" | "concepts" | "lessons" | "usage";

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise(resolve => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings");
      if (!db.objectStoreNames.contains("concepts")) db.createObjectStore("concepts", { keyPath: "id" });
      if (!db.objectStoreNames.contains("lessons")) db.createObjectStore("lessons", { keyPath: "id" });
      if (!db.objectStoreNames.contains("usage")) db.createObjectStore("usage", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
  return dbPromise;
}

async function run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

// In-memory fallback so the app still works when storage is blocked.
const memory = {
  settings: null as Settings | null,
  concepts: new Map<string, Concept>(),
  lessons: new Map<string, SavedLesson>(),
  usage: new Map<string, UsageEvent>(),
};

export async function loadSettings(): Promise<Settings> {
  const stored = await run<Settings>("settings", "readonly", s => s.get("app"));
  const merged = { ...DEFAULT_SETTINGS, ...(stored ?? memory.settings ?? {}) };
  memory.settings = merged;
  return merged;
}

export async function saveSettings(settings: Settings): Promise<void> {
  memory.settings = settings;
  await run("settings", "readwrite", s => s.put(settings, "app"));
}

export async function loadConcepts(): Promise<Concept[]> {
  const all = await run<Concept[]>("concepts", "readonly", s => s.getAll());
  if (all) return all;
  return Array.from(memory.concepts.values());
}

export async function saveConcept(concept: Concept): Promise<void> {
  memory.concepts.set(concept.id, concept);
  await run("concepts", "readwrite", s => s.put(concept));
}

export async function deleteConcept(id: string): Promise<void> {
  memory.concepts.delete(id);
  await run("concepts", "readwrite", s => s.delete(id));
}

export async function loadLessons(): Promise<SavedLesson[]> {
  const all = await run<SavedLesson[]>("lessons", "readonly", s => s.getAll());
  const list = all ?? Array.from(memory.lessons.values());
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveLesson(lesson: SavedLesson): Promise<void> {
  memory.lessons.set(lesson.id, lesson);
  await run("lessons", "readwrite", s => s.put(lesson));
}

export async function deleteLesson(id: string): Promise<void> {
  memory.lessons.delete(id);
  await run("lessons", "readwrite", s => s.delete(id));
}

export async function logUsage(conceptId: string): Promise<void> {
  const event: UsageEvent = { id: crypto.randomUUID(), conceptId, at: Date.now() };
  memory.usage.set(event.id, event);
  await run("usage", "readwrite", s => s.put(event));
}

export async function loadUsage(): Promise<UsageEvent[]> {
  const all = await run<UsageEvent[]>("usage", "readonly", s => s.getAll());
  return all ?? Array.from(memory.usage.values());
}

export async function clearAllData(): Promise<void> {
  memory.concepts.clear();
  memory.lessons.clear();
  memory.usage.clear();
  memory.settings = null;
  for (const store of ["settings", "concepts", "lessons", "usage"] as StoreName[]) {
    await run(store, "readwrite", s => s.clear());
  }
}

export interface ExportBundle {
  app: "EXPRESS";
  version: 1;
  exportedAt: string;
  settings: Settings;
  concepts: Concept[];
  lessons: SavedLesson[];
}

export async function exportData(settings: Settings): Promise<ExportBundle> {
  return {
    app: "EXPRESS",
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    concepts: await loadConcepts(),
    lessons: await loadLessons(),
  };
}
