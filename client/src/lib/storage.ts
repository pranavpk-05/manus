import type {
  Association,
  Concept,
  ConceptProgress,
  GestureProfile,
  InteractionEvent,
  LessonResultRecord,
  Passport,
  PhraseShortcut,
  RehearsalPreference,
  Routine,
  SavedLesson,
  SavedScene,
  Settings,
  SituationPack,
  UsageEvent,
} from "./types";
import { DEFAULT_PASSPORT, DEFAULT_SETTINGS } from "./types";

const DB_NAME = "express";
const DB_VERSION = 6;

type StoreName =
  | "settings"
  | "concepts"
  | "lessons"
  | "usage"
  | "scenes"
  | "progress"
  | "results"
  | "packs"
  | "shortcuts"
  | "agentCache"
  | "routines"
  | "rehearsal"
  | "passport"
  | "gestures"
  | "associations"
  | "events";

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
      if (!db.objectStoreNames.contains("scenes")) db.createObjectStore("scenes", { keyPath: "id" });
      if (!db.objectStoreNames.contains("progress")) db.createObjectStore("progress", { keyPath: "key" });
      if (!db.objectStoreNames.contains("results")) db.createObjectStore("results", { keyPath: "lessonId" });
      if (!db.objectStoreNames.contains("packs")) db.createObjectStore("packs", { keyPath: "id" });
      if (!db.objectStoreNames.contains("shortcuts")) db.createObjectStore("shortcuts", { keyPath: "id" });
      if (!db.objectStoreNames.contains("agentCache")) db.createObjectStore("agentCache");
      if (!db.objectStoreNames.contains("routines")) db.createObjectStore("routines", { keyPath: "id" });
      if (!db.objectStoreNames.contains("rehearsal")) db.createObjectStore("rehearsal", { keyPath: "id" });
      if (!db.objectStoreNames.contains("passport")) db.createObjectStore("passport");
      if (!db.objectStoreNames.contains("gestures")) db.createObjectStore("gestures");
      if (!db.objectStoreNames.contains("associations")) db.createObjectStore("associations", { keyPath: "id" });
      if (!db.objectStoreNames.contains("events")) db.createObjectStore("events", { keyPath: "id" });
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
  scenes: new Map<string, SavedScene>(),
  progress: new Map<string, ConceptProgress>(),
  results: new Map<string, LessonResultRecord>(),
  packs: new Map<string, SituationPack>(),
  shortcuts: new Map<string, PhraseShortcut>(),
  agentCache: new Map<string, { at: number; value: unknown }>(),
  routines: new Map<string, Routine>(),
  rehearsal: new Map<string, RehearsalPreference>(),
  passport: null as Passport | null,
  gestures: null as GestureProfile | null,
  associations: new Map<string, Association>(),
  events: new Map<string, InteractionEvent>(),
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

/* -------------------------------- Scenes -------------------------------- */

export async function loadScenes(): Promise<SavedScene[]> {
  const all = await run<SavedScene[]>("scenes", "readonly", s => s.getAll());
  const list = all ?? Array.from(memory.scenes.values());
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveScene(scene: SavedScene): Promise<void> {
  memory.scenes.set(scene.id, scene);
  await run("scenes", "readwrite", s => s.put(scene));
}

export async function deleteScene(id: string): Promise<void> {
  memory.scenes.delete(id);
  await run("scenes", "readwrite", s => s.delete(id));
}

/* ----------------------------- Learning progress ----------------------------- */

export async function loadProgress(): Promise<ConceptProgress[]> {
  const all = await run<ConceptProgress[]>("progress", "readonly", s => s.getAll());
  return all ?? Array.from(memory.progress.values());
}

export async function saveProgress(progress: ConceptProgress): Promise<void> {
  memory.progress.set(progress.key, progress);
  await run("progress", "readwrite", s => s.put(progress));
}

export async function loadResults(): Promise<LessonResultRecord[]> {
  const all = await run<LessonResultRecord[]>("results", "readonly", s => s.getAll());
  return all ?? Array.from(memory.results.values());
}

export async function saveResult(result: LessonResultRecord): Promise<void> {
  memory.results.set(result.lessonId, result);
  await run("results", "readwrite", s => s.put(result));
}

/* --------------------------- Agent results (local) --------------------------- */

export async function loadPacks(): Promise<SituationPack[]> {
  const all = await run<SituationPack[]>("packs", "readonly", s => s.getAll());
  const list = all ?? Array.from(memory.packs.values());
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function savePack(pack: SituationPack): Promise<void> {
  memory.packs.set(pack.id, pack);
  await run("packs", "readwrite", s => s.put(pack));
}

export async function deletePack(id: string): Promise<void> {
  memory.packs.delete(id);
  await run("packs", "readwrite", s => s.delete(id));
}

export async function loadShortcuts(): Promise<PhraseShortcut[]> {
  const all = await run<PhraseShortcut[]>("shortcuts", "readonly", s => s.getAll());
  const list = all ?? Array.from(memory.shortcuts.values());
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveShortcut(shortcut: PhraseShortcut): Promise<void> {
  memory.shortcuts.set(shortcut.id, shortcut);
  await run("shortcuts", "readwrite", s => s.put(shortcut));
}

export async function deleteShortcut(id: string): Promise<void> {
  memory.shortcuts.delete(id);
  await run("shortcuts", "readwrite", s => s.delete(id));
}

/* ------------------------------ Daily routines ------------------------------ */

export async function loadRoutines(): Promise<Routine[]> {
  const all = await run<Routine[]>("routines", "readonly", s => s.getAll());
  const list = all ?? Array.from(memory.routines.values());
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveRoutine(routine: Routine): Promise<void> {
  memory.routines.set(routine.id, routine);
  await run("routines", "readwrite", s => s.put(routine));
}

export async function deleteRoutine(id: string): Promise<void> {
  memory.routines.delete(id);
  await run("routines", "readwrite", s => s.delete(id));
}

/* --------------------------- Rehearsal preferences --------------------------- */

export async function loadRehearsalPrefs(): Promise<RehearsalPreference[]> {
  const all = await run<RehearsalPreference[]>("rehearsal", "readonly", s => s.getAll());
  return all ?? Array.from(memory.rehearsal.values());
}

export async function saveRehearsalPref(pref: RehearsalPreference): Promise<void> {
  memory.rehearsal.set(pref.id, pref);
  await run("rehearsal", "readwrite", s => s.put(pref));
}

/* --------------------------- Communication passport --------------------------- */

export async function loadPassport(): Promise<Passport> {
  const stored = await run<Passport>("passport", "readonly", s => s.get("me"));
  const merged = { ...DEFAULT_PASSPORT, ...(stored ?? memory.passport ?? {}) };
  memory.passport = merged;
  return merged;
}

export async function savePassport(passport: Passport): Promise<void> {
  memory.passport = passport;
  await run("passport", "readwrite", s => s.put(passport, "me"));
}

/* --------------------------- Personal gestures --------------------------- */

export async function loadGestureProfile(): Promise<GestureProfile | null> {
  const stored = await run<GestureProfile>("gestures", "readonly", s => s.get("profile"));
  return stored ?? memory.gestures;
}

export async function saveGestureProfile(profile: GestureProfile): Promise<void> {
  memory.gestures = profile;
  await run("gestures", "readwrite", s => s.put(profile, "profile"));
}

/** Cache finished agent results locally so a repeat does not cost a new task. */
export async function cacheAgentResult(key: string, value: unknown): Promise<void> {
  const entry = { at: Date.now(), value };
  memory.agentCache.set(key, entry);
  await run("agentCache", "readwrite", s => s.put(entry, key));
}

export async function readAgentCache(key: string, maxAgeMs = 24 * 60 * 60_000): Promise<unknown | null> {
  const entry = await run<{ at: number; value: unknown } | undefined>("agentCache", "readonly", s => s.get(key));
  const found = entry ?? memory.agentCache.get(key);
  if (!found || Date.now() - found.at > maxAgeMs) return null;
  return found.value;
}

/* --------------------- Personal communication graph --------------------- */

export async function loadAssociations(): Promise<Association[]> {
  const all = await run<Association[]>("associations", "readonly", s => s.getAll());
  return all ?? Array.from(memory.associations.values());
}

export async function recordAssociation(context: Association["context"], conceptId: string, accepted: boolean): Promise<Association> {
  const id = `${context}:${conceptId}`;
  const existing = (await run<Association | undefined>("associations", "readonly", s => s.get(id))) ?? memory.associations.get(id);
  const next: Association = {
    id,
    context,
    conceptId,
    count: (existing?.count ?? 0) + 1,
    accepted: (existing?.accepted ?? 0) + (accepted ? 1 : 0),
    lastAt: Date.now(),
  };
  memory.associations.set(id, next);
  await run("associations", "readwrite", s => s.put(next));
  return next;
}

export async function deleteAssociation(id: string): Promise<void> {
  memory.associations.delete(id);
  await run("associations", "readwrite", s => s.delete(id));
}

export async function loadEvents(): Promise<InteractionEvent[]> {
  const all = await run<InteractionEvent[]>("events", "readonly", s => s.getAll());
  const list = all ?? Array.from(memory.events.values());
  return list.sort((a, b) => b.at - a.at);
}

/** Append to the local replay log, keeping the newest 300 events. */
export async function logEvent(event: Omit<InteractionEvent, "id" | "at"> & { at?: number }): Promise<InteractionEvent> {
  const entry: InteractionEvent = {
    ...event,
    id: crypto.randomUUID(),
    at: event.at ?? Date.now(),
  };
  memory.events.set(entry.id, entry);
  await run("events", "readwrite", s => s.put(entry));
  if (memory.events.size > 300) {
    const oldest = [...memory.events.values()].sort((a, b) => a.at - b.at).slice(0, memory.events.size - 300);
    for (const item of oldest) {
      memory.events.delete(item.id);
      await run("events", "readwrite", s => s.delete(item.id));
    }
  }
  return entry;
}

export async function clearEvents(): Promise<void> {
  memory.events.clear();
  await run("events", "readwrite", s => s.clear());
}

export async function clearAllData(): Promise<void> {
  memory.concepts.clear();
  memory.lessons.clear();
  memory.usage.clear();
  memory.scenes.clear();
  memory.progress.clear();
  memory.results.clear();
  memory.packs.clear();
  memory.shortcuts.clear();
  memory.agentCache.clear();
  memory.routines.clear();
  memory.rehearsal.clear();
  memory.passport = null;
  memory.gestures = null;
  memory.associations.clear();
  memory.events.clear();
  memory.settings = null;
  for (const store of [
    "settings",
    "concepts",
    "lessons",
    "usage",
    "scenes",
    "progress",
    "results",
    "packs",
    "shortcuts",
    "agentCache",
    "routines",
    "rehearsal",
    "passport",
    "gestures",
    "associations",
    "events",
  ] as StoreName[]) {
    await run(store, "readwrite", s => s.clear());
  }
}

export interface ExportBundle {
  app: "EXPRESS";
  version: 5;
  exportedAt: string;
  settings: Settings;
  concepts: Concept[];
  lessons: SavedLesson[];
  scenes: SavedScene[];
  progress: ConceptProgress[];
  results: LessonResultRecord[];
  packs: SituationPack[];
  shortcuts: PhraseShortcut[];
  routines: Routine[];
  rehearsal: RehearsalPreference[];
  passport: Passport;
  gestureProfile: GestureProfile | null;
  associations: Association[];
}

export async function exportData(settings: Settings): Promise<ExportBundle> {
  return {
    app: "EXPRESS",
    version: 5,
    exportedAt: new Date().toISOString(),
    settings,
    concepts: await loadConcepts(),
    lessons: await loadLessons(),
    scenes: await loadScenes(),
    progress: await loadProgress(),
    results: await loadResults(),
    packs: await loadPacks(),
    shortcuts: await loadShortcuts(),
    routines: await loadRoutines(),
    rehearsal: await loadRehearsalPrefs(),
    passport: await loadPassport(),
    gestureProfile: await loadGestureProfile(),
    associations: await loadAssociations(),
  };
}
