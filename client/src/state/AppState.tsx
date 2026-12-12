import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CORE_CONCEPTS } from "../lib/concepts";
import { t as translate } from "../lib/i18n";
import {
  deleteConcept,
  deleteLesson,
  loadConcepts,
  loadLessons,
  loadSettings,
  loadUsage,
  logUsage,
  saveConcept,
  saveLesson,
  saveSettings,
  clearAllData,
} from "../lib/storage";
import { onSpeakingChange, speak as speakText, stopSpeaking } from "../lib/speech";
import type { Concept, Lang, SavedLesson, Settings, UsageEvent } from "../lib/types";
import { DEFAULT_SETTINGS } from "../lib/types";

interface AppStateValue {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
  t: (key: string) => string;
  lang: Lang;
  outLang: Lang;
  customConcepts: Concept[];
  allConcepts: Concept[];
  addConcept: (concept: Concept) => Promise<void>;
  removeConcept: (id: string) => Promise<void>;
  lessons: SavedLesson[];
  addLesson: (lesson: SavedLesson) => Promise<void>;
  removeLesson: (id: string) => Promise<void>;
  usage: UsageEvent[];
  recordUsage: (conceptId: string) => void;
  frequentConcepts: Concept[];
  speakText: (text: string, lang?: Lang) => Promise<void>;
  stopSpeech: () => void;
  speaking: boolean;
  announce: (text: string) => void;
  overlayText: string | null;
  closeOverlay: () => void;
  online: boolean;
  clearEverything: () => Promise<void>;
  ready: boolean;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [customConcepts, setCustomConcepts] = useState<Concept[]>([]);
  const [lessons, setLessons] = useState<SavedLesson[]>([]);
  const [usage, setUsage] = useState<UsageEvent[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [overlayText, setOverlayText] = useState<string | null>(null);
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [ready, setReady] = useState(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [stored, concepts, savedLessons, events] = await Promise.all([loadSettings(), loadConcepts(), loadLessons(), loadUsage()]);
      if (cancelled) return;
      setSettings(stored);
      setCustomConcepts(concepts);
      setLessons(savedLessons);
      setUsage(events);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => onSpeakingChange(setSpeaking), []);

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textScale = settings.textScale;
    root.dataset.contrast = settings.highContrast ? "high" : "normal";
    root.dataset.motion = settings.reduceMotion ? "reduced" : "normal";
    root.lang = settings.interfaceLang;
  }, [settings.textScale, settings.highContrast, settings.reduceMotion, settings.interfaceLang]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    const next = { ...DEFAULT_SETTINGS, interfaceLang: settingsRef.current.interfaceLang, outputLang: settingsRef.current.outputLang };
    setSettings(next);
    void saveSettings(next);
  }, []);

  const addConcept = useCallback(async (concept: Concept) => {
    await saveConcept(concept);
    setCustomConcepts(prev => [...prev.filter(x => x.id !== concept.id), concept]);
  }, []);

  const removeConcept = useCallback(async (id: string) => {
    await deleteConcept(id);
    setCustomConcepts(prev => prev.filter(x => x.id !== id));
  }, []);

  const addLesson = useCallback(async (lesson: SavedLesson) => {
    await saveLesson(lesson);
    setLessons(prev => [lesson, ...prev.filter(x => x.id !== lesson.id)]);
  }, []);

  const removeLesson = useCallback(async (id: string) => {
    await deleteLesson(id);
    setLessons(prev => prev.filter(x => x.id !== id));
  }, []);

  const recordUsage = useCallback((conceptId: string) => {
    const event: UsageEvent = { id: crypto.randomUUID(), conceptId, at: Date.now() };
    setUsage(prev => [...prev.slice(-400), event]);
    void logUsage(conceptId);
  }, []);

  const allConcepts = useMemo(() => [...CORE_CONCEPTS, ...customConcepts], [customConcepts]);

  const frequentConcepts = useMemo(() => {
    const now = Date.now();
    const scores = new Map<string, number>();
    for (const event of usage) {
      const ageDays = (now - event.at) / 86_400_000;
      const decay = Math.max(0.15, 1 - ageDays / 21);
      scores.set(event.conceptId, (scores.get(event.conceptId) ?? 0) + decay);
    }
    const ranked = [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => allConcepts.find(c => c.id === id))
      .filter((c): c is Concept => Boolean(c));
    const custom = customConcepts.filter(c => !ranked.some(r => r.id === c.id)).slice(0, 2);
    return [...ranked, ...custom].slice(0, 6);
  }, [usage, allConcepts, customConcepts]);

  const speak = useCallback(
    async (text: string, lang?: Lang) => {
      const current = settingsRef.current;
      await speakText(text, {
        lang: lang ?? current.outputLang,
        rate: current.speechRate,
        preferServer: current.serverVoice,
      });
    },
    []
  );

  const announce = useCallback((text: string) => {
    setOverlayText(text);
    void speak(text);
  }, [speak]);

  const closeOverlay = useCallback(() => {
    setOverlayText(null);
    stopSpeaking();
  }, []);

  const clearEverything = useCallback(async () => {
    await clearAllData();
    setCustomConcepts([]);
    setLessons([]);
    setUsage([]);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const value: AppStateValue = {
    settings,
    updateSettings,
    resetSettings,
    t: (key: string) => translate(key, settings.interfaceLang),
    lang: settings.interfaceLang,
    outLang: settings.outputLang,
    customConcepts,
    allConcepts,
    addConcept,
    removeConcept,
    lessons,
    addLesson,
    removeLesson,
    usage,
    recordUsage,
    frequentConcepts,
    speakText: speak,
    stopSpeech: stopSpeaking,
    speaking,
    announce,
    overlayText,
    closeOverlay,
    online,
    clearEverything,
    ready,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useApp(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useApp must be used inside AppStateProvider");
  return ctx;
}
