import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CORE_CONCEPTS } from "../lib/concepts";
import { t as translate } from "../lib/i18n";
import {
  clearEvents,
  clearAllData,
  deleteAssociation,
  deleteConcept,
  deleteLesson,
  deletePack,
  deleteScene,
  deleteShortcut,
  loadAssociations,
  loadConcepts,
  loadEvents,
  loadGestureProfile,
  loadLessons,
  loadPacks,
  loadPassport,
  loadProgress,
  loadRehearsalPrefs,
  loadResults,
  loadRoutines,
  loadScenes,
  loadShortcuts,
  loadSettings,
  loadUsage,
  logEvent,
  logUsage,
  recordAssociation,
  saveConcept,
  saveGestureProfile,
  saveLesson,
  savePack,
  savePassport,
  saveProgress,
  saveRehearsalPref,
  saveResult,
  saveRoutine,
  saveScene,
  saveShortcut,
  saveSettings,
  deleteRoutine,
} from "../lib/storage";
import { onSpeakingChange, speak as speakText, stopSpeaking } from "../lib/speech";
import { nextSchedule } from "../lib/progress";
import type {
  Association,
  Concept,
  ConceptProgress,
  CommunicationContext,
  GestureProfile,
  InteractionEvent,
  Lang,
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
} from "../lib/types";
import { DEFAULT_PASSPORT, DEFAULT_SETTINGS } from "../lib/types";

interface AppStateValue {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
  t: (key: string) => string;
  lang: Lang;
  outLang: Lang;
  partnerLang: Lang | "auto";
  customConcepts: Concept[];
  allConcepts: Concept[];
  addConcept: (concept: Concept) => Promise<void>;
  removeConcept: (id: string) => Promise<void>;
  lessons: SavedLesson[];
  addLesson: (lesson: SavedLesson) => Promise<void>;
  removeLesson: (id: string) => Promise<void>;
  usage: UsageEvent[];
  recordUsage: (conceptId: string, options?: { context?: CommunicationContext; accepted?: boolean }) => void;
  associations: Association[];
  removeAssociation: (id: string) => Promise<void>;
  events: InteractionEvent[];
  logInteraction: (kind: InteractionEvent["kind"], detail: string, options?: { context?: CommunicationContext; durationMs?: number }) => void;
  clearInteractionLog: () => Promise<void>;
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
  scenes: SavedScene[];
  addScene: (scene: SavedScene) => Promise<void>;
  removeScene: (id: string) => Promise<void>;
  progress: ConceptProgress[];
  recordAttempt: (key: string, correct: boolean, presentation?: ConceptProgress["presentation"]) => Promise<void>;
  saveExplanation: (key: string, style: "visual" | "audio", text: string) => Promise<void>;
  dueProgress: ConceptProgress[];
  results: LessonResultRecord[];
  recordLessonResult: (result: LessonResultRecord) => Promise<void>;
  packs: SituationPack[];
  addPack: (pack: SituationPack) => Promise<void>;
  removePack: (id: string) => Promise<void>;
  shortcuts: PhraseShortcut[];
  addShortcut: (shortcut: PhraseShortcut) => Promise<void>;
  removeShortcut: (id: string) => Promise<void>;
  routines: Routine[];
  saveRoutine: (routine: Routine) => Promise<void>;
  removeRoutine: (id: string) => Promise<void>;
  passport: Passport;
  updatePassport: (patch: Partial<Passport>) => Promise<void>;
  rehearsalPrefs: RehearsalPreference[];
  recordRehearsalChoice: (packId: string, stepIndex: number, optionId: string) => Promise<void>;
  gestureProfile: GestureProfile | null;
  saveGestures: (profile: GestureProfile) => Promise<void>;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [customConcepts, setCustomConcepts] = useState<Concept[]>([]);
  const [lessons, setLessons] = useState<SavedLesson[]>([]);
  const [usage, setUsage] = useState<UsageEvent[]>([]);
  const [scenes, setScenes] = useState<SavedScene[]>([]);
  const [progress, setProgress] = useState<ConceptProgress[]>([]);
  const [results, setResults] = useState<LessonResultRecord[]>([]);
  const [packs, setPacks] = useState<SituationPack[]>([]);
  const [shortcuts, setShortcuts] = useState<PhraseShortcut[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [passport, setPassport] = useState<Passport>(DEFAULT_PASSPORT);
  const [rehearsalPrefs, setRehearsalPrefs] = useState<RehearsalPreference[]>([]);
  const [gestureProfile, setGestureProfile] = useState<GestureProfile | null>(null);
  const [associations, setAssociations] = useState<Association[]>([]);
  const [events, setEvents] = useState<InteractionEvent[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [overlayText, setOverlayText] = useState<string | null>(null);
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [ready, setReady] = useState(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const passportRef = useRef(passport);
  passportRef.current = passport;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [
        stored,
        concepts,
        savedLessons,
        events,
        savedScenes,
        savedProgress,
        savedResults,
        savedPacks,
        savedShortcuts,
        savedRoutines,
        savedPassport,
        savedRehearsal,
        savedGestures,
        savedAssociations,
        savedEvents,
      ] = await Promise.all([
        loadSettings(),
        loadConcepts(),
        loadLessons(),
        loadUsage(),
        loadScenes(),
        loadProgress(),
        loadResults(),
        loadPacks(),
        loadShortcuts(),
        loadRoutines(),
        loadPassport(),
        loadRehearsalPrefs(),
        loadGestureProfile(),
        loadAssociations(),
        loadEvents(),
      ]);
      if (cancelled) return;
      setSettings(stored);
      setCustomConcepts(concepts);
      setLessons(savedLessons);
      setUsage(events);
      setScenes(savedScenes);
      setProgress(savedProgress);
      setResults(savedResults);
      setPacks(savedPacks);
      setShortcuts(savedShortcuts);
      setRoutines(savedRoutines);
      setPassport(savedPassport);
      setRehearsalPrefs(savedRehearsal);
      setGestureProfile(savedGestures);
      setAssociations(savedAssociations);
      setEvents(savedEvents);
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

  const addScene = useCallback(async (scene: SavedScene) => {
    await saveScene(scene);
    setScenes(prev => [scene, ...prev.filter(x => x.id !== scene.id)]);
  }, []);

  const removeScene = useCallback(async (id: string) => {
    await deleteScene(id);
    setScenes(prev => prev.filter(x => x.id !== id));
  }, []);

  const recordUsage = useCallback((conceptId: string, options?: { context?: CommunicationContext; accepted?: boolean }) => {
    const event: UsageEvent = { id: crypto.randomUUID(), conceptId, at: Date.now() };
    setUsage(prev => [...prev.slice(-400), event]);
    void logUsage(conceptId);
    if (options?.context) {
      void recordAssociation(options.context, conceptId, Boolean(options.accepted)).then(saved => {
        setAssociations(prev => [...prev.filter(item => item.id !== saved.id), saved]);
      });
    }
  }, []);

  const logInteraction = useCallback(
    (kind: InteractionEvent["kind"], detail: string, options?: { context?: CommunicationContext; durationMs?: number }) => {
      const entry: InteractionEvent = {
        id: crypto.randomUUID(),
        at: Date.now(),
        kind,
        detail,
        context: options?.context,
        durationMs: options?.durationMs,
      };
      setEvents(prev => [entry, ...prev].slice(0, 300));
      void logEvent({ kind, detail, context: options?.context, durationMs: options?.durationMs, at: entry.at });
    },
    []
  );

  const removeAssociation = useCallback(async (id: string) => {
    await deleteAssociation(id);
    setAssociations(prev => prev.filter(item => item.id !== id));
  }, []);

  const clearInteractionLog = useCallback(async () => {
    await clearEvents();
    setEvents([]);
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

  const speak = useCallback(async (text: string, lang?: Lang) => {
    const current = settingsRef.current;
    await speakText(text, {
      lang: lang ?? current.outputLang,
      rate: current.speechRate,
      preferServer: current.serverVoice,
    });
  }, []);

  const announce = useCallback(
    (text: string) => {
      setOverlayText(text);
      void speak(text);
    },
    [speak]
  );

  const closeOverlay = useCallback(() => {
    setOverlayText(null);
    stopSpeaking();
  }, []);

  /**
   * Record one practice attempt. Spacing uses correctness only — never how fast
   * the person answered, which would penalise motor or processing differences.
   */
  const recordAttempt = useCallback(async (key: string, correct: boolean, presentation?: ConceptProgress["presentation"]) => {
    const now = Date.now();
    setProgress(prev => {
      const existing = prev.find(p => p.key === key);
      const base: ConceptProgress = existing ?? {
        key,
        attempts: 0,
        correct: 0,
        presentation: "both",
        intervalDays: 0,
        ease: 2.4,
        dueAt: now,
        lastAt: 0,
      };
      const schedule = nextSchedule(correct, base.intervalDays, base.ease, now);
      const updated: ConceptProgress = {
        ...base,
        attempts: base.attempts + 1,
        correct: base.correct + (correct ? 1 : 0),
        presentation: presentation ?? base.presentation,
        ease: schedule.ease,
        intervalDays: schedule.intervalDays,
        dueAt: schedule.dueAt,
        lastAt: now,
      };
      void saveProgress(updated);
      return [...prev.filter(p => p.key !== key), updated];
    });
  }, []);

  const saveExplanation = useCallback(async (key: string, style: "visual" | "audio", text: string) => {
    setProgress(prev => {
      const existing = prev.find(p => p.key === key);
      const base: ConceptProgress = existing ?? {
        key,
        attempts: 0,
        correct: 0,
        presentation: style === "visual" ? "visual" : "audio",
        intervalDays: 0,
        ease: 2.4,
        dueAt: Date.now(),
        lastAt: 0,
      };
      const updated: ConceptProgress = {
        ...base,
        explanations: [...(base.explanations ?? []).slice(-3), { style, text, at: Date.now() }],
      };
      void saveProgress(updated);
      return [...prev.filter(p => p.key !== key), updated];
    });
  }, []);

  const recordLessonResult = useCallback(async (result: LessonResultRecord) => {
    await saveResult(result);
    setResults(prev => [...prev.filter(r => r.lessonId !== result.lessonId), result]);
  }, []);

  const addPack = useCallback(async (pack: SituationPack) => {
    await savePack(pack);
    setPacks(prev => [pack, ...prev.filter(p => p.id !== pack.id)]);
  }, []);

  const removePack = useCallback(async (id: string) => {
    await deletePack(id);
    setPacks(prev => prev.filter(p => p.id !== id));
  }, []);

  const addShortcut = useCallback(async (shortcut: PhraseShortcut) => {
    await saveShortcut(shortcut);
    setShortcuts(prev => [shortcut, ...prev.filter(s => s.id !== shortcut.id)]);
  }, []);

  const removeShortcut = useCallback(async (id: string) => {
    await deleteShortcut(id);
    setShortcuts(prev => prev.filter(s => s.id !== id));
  }, []);

  const addRoutine = useCallback(async (routine: Routine) => {
    await saveRoutine(routine);
    setRoutines(prev => [routine, ...prev.filter(r => r.id !== routine.id)]);
  }, []);

  const removeRoutine = useCallback(async (id: string) => {
    await deleteRoutine(id);
    setRoutines(prev => prev.filter(r => r.id !== id));
  }, []);

  const updatePassport = useCallback(async (patch: Partial<Passport>) => {
    const next: Passport = { ...passportRef.current, ...patch, updatedAt: Date.now() };
    passportRef.current = next;
    setPassport(next);
    await savePassport(next);
  }, []);

  const recordRehearsalChoice = useCallback(async (packId: string, stepIndex: number, optionId: string) => {
    const pref: RehearsalPreference = {
      id: `${packId}:${stepIndex}`,
      packId,
      stepIndex,
      optionId,
      at: Date.now(),
    };
    await saveRehearsalPref(pref);
    setRehearsalPrefs(prev => [...prev.filter(p => p.id !== pref.id), pref]);
  }, []);

  const saveGestures = useCallback(async (profile: GestureProfile) => {
    await saveGestureProfile(profile);
    setGestureProfile(profile);
  }, []);

  const clearEverything = useCallback(async () => {
    await clearAllData();
    setCustomConcepts([]);
    setLessons([]);
    setUsage([]);
    setScenes([]);
    setProgress([]);
    setResults([]);
    setPacks([]);
    setShortcuts([]);
    setRoutines([]);
    setPassport(DEFAULT_PASSPORT);
    setRehearsalPrefs([]);
    setGestureProfile(null);
    setAssociations([]);
    setEvents([]);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const dueProgress = useMemo(() => progress.filter(p => p.dueAt <= Date.now()).sort((a, b) => a.dueAt - b.dueAt), [progress]);

  // Keep the translator identity stable unless the interface language changes.
  // Effects that use `t` (such as the spoken board prompt) must not restart on
  // every unrelated state update, or they repeatedly speak the prompt.
  const t = useCallback((key: string) => translate(key, settings.interfaceLang), [settings.interfaceLang]);

  const value: AppStateValue = {
    settings,
    updateSettings,
    resetSettings,
    t,
    lang: settings.interfaceLang,
    outLang: settings.outputLang,
    partnerLang: settings.partnerLang,
    customConcepts,
    allConcepts,
    addConcept,
    removeConcept,
    lessons,
    addLesson,
    removeLesson,
    usage,
    recordUsage,
    associations,
    removeAssociation,
    events,
    logInteraction,
    clearInteractionLog,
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
    scenes,
    addScene,
    removeScene,
    progress,
    recordAttempt,
    saveExplanation,
    dueProgress,
    results,
    recordLessonResult,
    packs,
    addPack,
    removePack,
    shortcuts,
    addShortcut,
    removeShortcut,
    routines,
    saveRoutine: addRoutine,
    removeRoutine,
    passport,
    updatePassport,
    rehearsalPrefs,
    recordRehearsalChoice,
    gestureProfile,
    saveGestures,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useApp(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useApp must be used inside AppStateProvider");
  return ctx;
}
