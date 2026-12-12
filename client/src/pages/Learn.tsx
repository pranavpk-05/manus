import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  FileText,
  Footprints,
  GraduationCap,
  ImagePlus,
  MessageCircle,
  Pencil,
  Play,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { AppShell } from "../components/AppShell";
import { AgentStatus } from "../components/AgentStatus";
import { CameraCapture } from "../components/CameraCapture";
import { ConceptIcon } from "../components/ConceptIcon";
import { RehearsalPlayer } from "../components/RehearsalPlayer";
import { RoutineEditor } from "../components/RoutineEditor";
import { RoutinePlayer } from "../components/RoutinePlayer";
import { fileToDataUrl } from "../lib/image";
import { isFinished, lessonStepCount, nextStep, previousStep } from "../lib/lesson";
import { LESSON_TOPICS, guessIcon } from "../lib/concepts";
import { extractPdfText } from "../lib/pdf";
import { ROUTINE_TEMPLATES, templateToRoutine } from "../lib/routines";
import { trpc } from "../lib/trpc";
import { cacheAgentResult, readAgentCache } from "../lib/storage";
import { useAgentJob } from "../lib/useAgentJob";
import type {
  AgentLessonResult,
  Concept,
  Lesson,
  LessonActivity,
  RecognizeResult,
  RecognizedObject,
  Routine,
  SavedLesson,
  SituationPack,
} from "../lib/types";
import { useApp } from "../state/AppState";

type Mode =
  | "home"
  | "camera"
  | "analyzing"
  | "objects"
  | "generating"
  | "doc"
  | "pageCamera"
  | "text"
  | "player"
  | "rehearsal"
  | "routineEdit"
  | "routinePlayer";

function makeSavedLesson(lesson: Lesson, lang: SavedLesson["lang"], source: SavedLesson["source"], sourceLabel?: string): SavedLesson {
  return {
    ...lesson,
    id: `lesson-${Date.now().toString(36)}`,
    lang,
    source,
    sourceLabel,
    createdAt: Date.now(),
  };
}

export default function Learn() {
  const {
    t,
    lang,
    outLang,
    lessons,
    addLesson,
    removeLesson,
    speakText,
    dueProgress,
    recordAttempt,
    allConcepts,
    progress,
    customConcepts,
    settings,
    packs,
    routines,
    saveRoutine,
    removeRoutine,
  } = useApp();
  const [, navigate] = useLocation();
  const [mode, setMode] = useState<Mode>("home");
  const [photo, setPhoto] = useState<string | null>(null);
  const [recognized, setRecognized] = useState<RecognizeResult | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string | undefined>(undefined);
  const [source, setSource] = useState<SavedLesson["source"]>("object");
  const [active, setActive] = useState<SavedLesson | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [personal, setPersonal] = useState<AgentLessonResult | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [rehearsalPack, setRehearsalPack] = useState<SituationPack | null>(null);
  const [routineDraft, setRoutineDraft] = useState<Routine | null>(null);
  const [activeRoutine, setActiveRoutine] = useState<Routine | null>(null);
  const [waitingLong, setWaitingLong] = useState(false);
  // Ignore a late AI response after the person has gone back or started again.
  const generationSeq = useRef(0);
  const pdfRef = useRef<HTMLInputElement | null>(null);

  const recognize = trpc.ai.recognize.useMutation();
  const lessonObject = trpc.ai.lessonFromObject.useMutation();
  const lessonText = trpc.ai.lessonFromText.useMutation();
  const lessonPage = trpc.ai.lessonFromImagePage.useMutation();
  const lessonTopic = trpc.ai.lessonFromTopic.useMutation();
  const agentStatus = trpc.agent.status.useQuery(undefined, { refetchInterval: 30_000, retry: false });
  const personalMutation = trpc.agent.lesson.useMutation();
  const personalJob = useAgentJob();

  useEffect(() => {
    if (personalJob.job?.status === "done" && personalJob.job.result) {
      setPersonal(personalJob.job.result as AgentLessonResult);
    }
  }, [personalJob.job]);

  const busy = lessonObject.isPending || lessonText.isPending || lessonPage.isPending || lessonTopic.isPending;

  const cancelGeneration = () => {
    generationSeq.current += 1;
    setWaitingLong(false);
    setMode("home");
    lessonObject.reset();
    lessonText.reset();
    lessonPage.reset();
    lessonTopic.reset();
  };

  useEffect(() => {
    if (mode !== "generating") {
      setWaitingLong(false);
      return;
    }
    const slowTimer = window.setTimeout(() => setWaitingLong(true), 4_000);
    const stopTimer = window.setTimeout(() => {
      generationSeq.current += 1;
      setWaitingLong(false);
      lessonObject.reset();
      lessonText.reset();
      lessonPage.reset();
      lessonTopic.reset();
      setError(t("lessonTimeout"));
      setMode("home");
    }, 35_000);
    return () => {
      window.clearTimeout(slowTimer);
      window.clearTimeout(stopTimer);
    };
    // Mutation objects are stable; only a mode change should restart the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, t]);

  useEffect(() => {
    const pending = window.sessionStorage.getItem("express:learn-object");
    if (!pending) return;
    window.sessionStorage.removeItem("express:learn-object");
    setSource("object");
    setSourceLabel(pending);
    setError(null);
    setMode("generating");
    const seq = ++generationSeq.current;
    lessonObject.mutate(
      { objectEn: pending, lang: outLang },
      {
        onSuccess: lesson => {
          if (seq !== generationSeq.current) return;
          if (!lesson) {
            setError(t("aiUnavailable"));
            setMode("home");
            return;
          }
          const saved = makeSavedLesson(lesson, outLang, "object", pending);
          void addLesson(saved);
          setActive(saved);
          setMode("player");
        },
        onError: err => {
          if (seq !== generationSeq.current) return;
          setError(err.message || t("aiUnavailable"));
          setMode("home");
        },
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openLesson = (lesson: SavedLesson) => {
    setActive(lesson);
    setMode("player");
  };

  const finishGeneration = (lesson: Lesson | null | undefined, kind: SavedLesson["source"], label?: string) => {
    if (!lesson) {
      setError(t("aiUnavailable"));
      setMode("home");
      return;
    }
    if (lesson.title === "Not readable") {
      setError(t("emptyLesson"));
      setMode("home");
      return;
    }
    const saved = makeSavedLesson(lesson, outLang, kind, label);
    void addLesson(saved);
    setActive(saved);
    setMode("player");
  };

  const analyzePhoto = (dataUrl: string) => {
    setPhoto(dataUrl);
    setMode("analyzing");
    setError(null);
    recognize.mutate(
      { image: dataUrl, lang: outLang },
      {
        onSuccess: data => {
          if (!data) {
            setError(t("aiUnavailable"));
            setMode("home");
            return;
          }
          setRecognized(data);
          setMode("objects");
        },
        onError: err => {
          setError(err.message || t("aiUnavailable"));
          setMode("home");
        },
      }
    );
  };

  const generateFromObject = (object: RecognizedObject) => {
    setSource("object");
    setSourceLabel(object.label_en);
    setError(null);
    setMode("generating");
    const seq = ++generationSeq.current;
    lessonObject.mutate(
      { objectEn: object.label_en, lang: outLang },
      { onSuccess: lesson => {
        if (seq !== generationSeq.current) return;
        finishGeneration(lesson, "object", object.label_en);
      }, onError: err => {
        if (seq !== generationSeq.current) return;
        setError(err.message || t("aiUnavailable"));
        setMode("home");
      } }
    );
  };

  const generateFromPage = (dataUrl: string) => {
    setPhoto(dataUrl);
    setError(null);
    setMode("generating");
    const seq = ++generationSeq.current;
    lessonPage.mutate(
      { image: dataUrl, lang: outLang },
      { onSuccess: lesson => {
        if (seq !== generationSeq.current) return;
        finishGeneration(lesson, "document", t("uploadPage"));
      }, onError: err => {
        if (seq !== generationSeq.current) return;
        setError(err.message || t("aiUnavailable"));
        setMode("home");
      } }
    );
  };

  const generateFromText = () => {
    if (text.trim().length < 40) {
      setError(t("emptyLesson"));
      return;
    }
    setError(null);
    setMode("generating");
    const seq = ++generationSeq.current;
    lessonText.mutate(
      { text: text.trim(), lang: outLang, title: sourceLabel },
      { onSuccess: lesson => {
        if (seq !== generationSeq.current) return;
        finishGeneration(lesson, "document", sourceLabel);
      }, onError: err => {
        if (seq !== generationSeq.current) return;
        setError(err.message || t("aiUnavailable"));
        setMode("home");
      } }
    );
  };

  const generateFromTopic = (topic: (typeof LESSON_TOPICS)[number]) => {
    setSourceLabel(topic.labels[lang]);
    setError(null);
    setMode("generating");
    const seq = ++generationSeq.current;
    lessonTopic.mutate(
      { topic: topic.prompt, lang: outLang },
      { onSuccess: lesson => {
        if (seq !== generationSeq.current) return;
        finishGeneration(lesson, "topic", topic.labels[lang]);
      }, onError: err => {
        if (seq !== generationSeq.current) return;
        setError(err.message || t("aiUnavailable"));
        setMode("home");
      } }
    );
  };

  const makePersonalLesson = async () => {
    setAgentError(null);
    if (!settings.agentEnabled) {
      setAgentError(t("turnOnAgent"));
      return;
    }
    if (!settings.agentShareLearning) {
      setAgentError(t("needConsent"));
      return;
    }
    if (!agentStatus.data?.configured) {
      setAgentError(t("agentNotConfigured"));
      return;
    }
    const now = Date.now();
    const focus = progress
      .slice()
      .sort((a, b) => b.lastAt - a.lastAt)
      .slice(0, 8)
      .map(item => {
        const vocabWord = item.key.startsWith("vocab:") ? item.key.slice(6) : null;
        const concept = allConcepts.find(c => c.id === item.key);
        const label = vocabWord ?? concept?.labels[outLang] ?? item.key;
        const status: "saved" | "practised" | "demonstrated" | "due" =
          item.attempts === 0 ? "saved" : item.dueAt <= now ? "due" : item.correct > 0 ? "demonstrated" : "practised";
        return { key: item.key, label, status, attempts: item.attempts, correct: item.correct };
      });
    const savedVocabulary = customConcepts
      .filter(c => !progress.some(p => p.key === c.id))
      .slice(0, 12)
      .map(c => c.labels.en);
    if (!focus.length && !savedVocabulary.length) {
      setAgentError(t("personalLessonHelp"));
      return;
    }
    const cacheKey = `lesson:${outLang}:${JSON.stringify(focus)}:${JSON.stringify(savedVocabulary)}`;
    const cached = await readAgentCache(cacheKey);
    if (cached) {
      setPersonal(cached as AgentLessonResult);
      return;
    }
    personalMutation.mutate(
      { lang: outLang, interfaceLang: lang, focus, savedVocabulary },
      {
        onSuccess: async job => {
          personalJob.start(job);
          if (job.status === "done" && job.result) {
            setPersonal(job.result as AgentLessonResult);
            await cacheAgentResult(cacheKey, job.result);
          }
        },
        onError: err => setAgentError(err.message || t("aiUnavailable")),
      }
    );
  };

  const onPdf = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const extracted = await extractPdfText(file);
      if (extracted.trim().length < 40) {
        setError(t("emptyLesson"));
        return;
      }
      setText(extracted);
      setSourceLabel(file.name.replace(/\.pdf$/i, ""));
      setMode("text");
    } catch {
      setError(t("emptyLesson"));
    }
  };

  if (mode === "rehearsal" && rehearsalPack) {
    return (
      <RehearsalPlayer
        pack={rehearsalPack}
        onExit={() => {
          setRehearsalPack(null);
          setMode("home");
        }}
      />
    );
  }

  if (mode === "routineEdit" && routineDraft) {
    return (
      <RoutineEditor
        routine={routineDraft}
        onSave={async saved => {
          await saveRoutine(saved);
          setActiveRoutine(saved);
          setMode("routinePlayer");
        }}
        onCancel={() => setMode("home")}
      />
    );
  }

  if (mode === "routinePlayer" && activeRoutine) {
    return (
      <RoutinePlayer
        routine={activeRoutine}
        onExit={() => setMode("home")}
        onEdit={() => {
          setRoutineDraft(activeRoutine);
          setMode("routineEdit");
        }}
      />
    );
  }

  if (mode === "player" && active) {
    return (
      <LessonPlayer
        lesson={active}
        onExit={() => {
          setActive(null);
          setMode("home");
        }}
        onAnother={() => {
          setActive(null);
          setMode("home");
        }}
      />
    );
  }

  return (
    <AppShell title={t("learn")} wide>
      <h1 className="sr-only">{t("learn")}</h1>
      {error ? (
        <div className="panel mb-3 flex items-start justify-between gap-3 border-destructive/40 p-3" role="alert">
          <p className="text-sm font-medium">{error}</p>
          <button type="button" data-scan className="btn btn-ghost" onClick={() => setError(null)} aria-label={t("close")}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {mode === "home" ? (
        <div className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              data-scan
              onClick={() => setMode("camera")}
              className="module-card min-h-[170px]"
              style={{ color: "var(--module-learn)" }}
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--module-learn)_14%,white)]">
                <Camera className="h-8 w-8" strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-xl font-extrabold text-foreground">{t("lessonFrom")}</span>
                <span className="block text-sm text-muted-foreground">{t("lessonFromPhotoDesc")}</span>
              </span>
            </button>
            <button
              type="button"
              data-scan
              onClick={() => setMode("doc")}
              className="module-card min-h-[170px]"
              style={{ color: "var(--module-learn)" }}
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--module-learn)_14%,white)]">
                <FileText className="h-8 w-8" strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-xl font-extrabold text-foreground">{t("lessonFromDoc")}</span>
                <span className="block text-sm text-muted-foreground">{t("lessonFromDocDesc")}</span>
              </span>
            </button>
          </div>

          <section aria-label={t("lessonTopics")}>
            <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("lessonTopics")}</h2>
            <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))" }}>
              {LESSON_TOPICS.map(topic => (
                <button key={topic.id} type="button" data-scan className="tile" onClick={() => generateFromTopic(topic)}>
                  <ConceptIcon icon={topic.icon} className="h-9 w-9" />
                  <span className="tile-label">{topic.labels[lang]}</span>
                </button>
              ))}
            </div>
          </section>

          <section aria-label={t("personalLesson")} className="panel p-4">
            <h2 className="text-lg font-bold">{t("personalLesson")}</h2>
            <p className="mb-2 text-sm text-muted-foreground">{t("personalLessonHelp")}</p>
            <button
              type="button"
              data-scan
              className="btn btn-primary whitespace-normal text-center"
              onClick={() => void makePersonalLesson()}
              disabled={personalJob.busy || personalMutation.isPending || !settings.agentShareLearning}
            >
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              {t("personalLesson")}
            </button>
            <div className="mt-2">
              <AgentStatus job={personalJob.job} pollError={personalJob.pollError} onCancel={() => void personalJob.stop()} />
            </div>
            {agentError ? (
              <p className="mt-2 rounded-lg border border-border bg-card p-2 text-sm" role="alert">
                {agentError}
              </p>
            ) : null}
            {personal ? (
              <div className="mt-3 rounded-xl border border-border p-3">
                <h3 className="text-base font-bold">{personal.title}</h3>
                <p className="text-sm text-muted-foreground">{personal.objective}</p>
                {personal.focus_concepts.length ? (
                  <ul className="mt-2 grid gap-1 text-sm">
                    {personal.focus_concepts.map(item => (
                      <li key={item.key} className="rounded-lg border border-border p-2">
                        <span className="font-semibold">{item.label}</span>
                        <span className="block text-muted-foreground">{item.reason}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="mt-2 text-xs text-muted-foreground">
                  {personal.sections.length} · {personal.activities.length} + {personal.review_activities.length}
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    data-scan
                    className="btn btn-primary"
                    onClick={() => {
                      const lesson: Lesson = {
                        title: personal.title,
                        objective: personal.objective,
                        sections: personal.sections,
                        example: personal.example,
                        activities: personal.activities,
                        vocabulary: personal.vocabulary,
                      };
                      const saved = makeSavedLesson(lesson, outLang, "agent", personal.title);
                      void addLesson(saved);
                      setPersonal(null);
                      personalJob.reset();
                      setActive(saved);
                      setMode("player");
                    }}
                  >
                    <Check className="h-5 w-5" aria-hidden="true" />
                    {t("makeLesson")}
                  </button>
                  <button
                    type="button"
                    data-scan
                    className="btn"
                    onClick={() => {
                      setPersonal(null);
                      personalJob.reset();
                    }}
                  >
                    {t("discard")}
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          <section aria-label={t("conversationRehearsal")} className="panel p-4">
            <h2 className="text-lg font-bold">{t("conversationRehearsal")}</h2>
            <p className="mb-2 text-sm text-muted-foreground">{t("rehearsalHelp")}</p>
            {packs.length ? (
              <div className="grid gap-2">
                {packs.map(pack => (
                  <button
                    key={pack.id}
                    type="button"
                    data-scan
                    className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 text-left hover:border-primary hover:bg-accent"
                    onClick={() => {
                      setRehearsalPack(pack);
                      setMode("rehearsal");
                    }}
                  >
                    <MessageCircle className="h-7 w-7 shrink-0 text-[var(--module-learn)]" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-semibold">{pack.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {t("practise")} · {pack.practice.length || pack.likelyQuestions.length}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-border bg-card p-3 text-sm text-muted-foreground">{t("noPacksForRehearsal")}</p>
            )}
          </section>

          <section aria-label={t("dailyRoutines")} className="panel p-4">
            <h2 className="text-lg font-bold">{t("dailyRoutines")}</h2>
            <p className="mb-2 text-sm text-muted-foreground">{t("dailyRoutinesHelp")}</p>
            {routines.length ? (
              <div className="grid gap-2">
                {routines.map(routine => (
                  <div key={routine.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-2">
                    <button
                      type="button"
                      data-scan
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-2 text-left hover:bg-accent"
                      onClick={() => {
                        setActiveRoutine(routine);
                        setMode("routinePlayer");
                      }}
                    >
                      <Footprints className="h-6 w-6 shrink-0 text-[var(--module-learn)]" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block truncate text-base font-semibold">{routine.title}</span>
                        <span className="block text-xs text-muted-foreground">
                          {routine.steps.length} {t("steps")}
                        </span>
                      </span>
                      <Play className="ml-auto h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      data-scan
                      className="btn btn-ghost"
                      aria-label={`${t("editRoutine")}: ${routine.title}`}
                      onClick={() => {
                        setRoutineDraft(routine);
                        setMode("routineEdit");
                      }}
                    >
                      <Pencil className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      data-scan
                      className="btn btn-ghost"
                      aria-label={`${t("deleteWord")}: ${routine.title}`}
                      onClick={() => void removeRoutine(routine.id)}
                    >
                      <Trash2 className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-border bg-card p-3 text-sm text-muted-foreground">{t("noRoutines")}</p>
            )}
            <h3 className="mb-1.5 mt-3 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("routineTemplates")}</h3>
            <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}>
              {ROUTINE_TEMPLATES.map(template => (
                <button
                  key={template.id}
                  type="button"
                  data-scan
                  className="tile"
                  onClick={() => {
                    setRoutineDraft(templateToRoutine(template));
                    setMode("routineEdit");
                  }}
                >
                  <ConceptIcon icon={template.icon} className="tile-icon" />
                  <span className="tile-label">{template.title}</span>
                </button>
              ))}
            </div>
          </section>

          <section aria-label={t("savedLessons")}>
            <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("savedLessons")}</h2>
            {lessons.length ? (
              <div className="grid gap-2">
                {lessons.map(lesson => (
                  <div key={lesson.id} className="panel flex items-center gap-2 p-2">
                    <button type="button" data-scan className="flex flex-1 items-center gap-3 rounded-lg p-2 text-left hover:bg-accent" onClick={() => openLesson(lesson)}>
                      <BookOpen className="h-6 w-6 shrink-0 text-[var(--module-learn)]" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block truncate text-base font-semibold">{lesson.title}</span>
                        <span className="block text-xs text-muted-foreground">
                          {lesson.source === "object"
                            ? t("objectLesson")
                            : lesson.source === "document"
                              ? t("source")
                              : lesson.source === "agent"
                                ? t("agent")
                                : t("aiLesson")}
                          {lesson.sourceLabel ? ` · ${lesson.sourceLabel}` : ""}
                        </span>
                      </span>
                      <ChevronRight className="ml-auto h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      data-scan
                      className="btn btn-ghost"
                      aria-label={`${t("deleteWord")}: ${lesson.title}`}
                      onClick={() => void removeLesson(lesson.id)}
                    >
                      <Trash2 className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="panel p-4 text-center text-sm text-muted-foreground">{t("noSavedLessons")}</p>
            )}
          </section>

          <section aria-label={t("reviewDue")}>
            <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("reviewDue")}</h2>
            {dueProgress.length ? (
              <div className="grid gap-2">
                {dueProgress.slice(0, 6).map(item => {
                  const vocabWord = item.key.startsWith("vocab:") ? item.key.slice(6) : null;
                  const lessonItem = item.key.startsWith("lesson:") ? lessons.find(l => l.id === item.key.slice(7)) : null;
                  const concept = allConcepts.find(c => c.id === item.key);
                  const label = vocabWord ?? lessonItem?.title ?? concept?.labels[outLang] ?? item.key;
                  return (
                    <div key={item.key} className="panel flex flex-wrap items-center gap-2 p-3">
                      <button type="button" data-scan className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => void speakText(label)}>
                        <ConceptIcon icon={lessonItem ? "book" : (concept?.icon ?? "idea")} className="h-6 w-6 shrink-0" />
                        <span className="truncate text-base font-semibold">{label}</span>
                      </button>
                      <button type="button" data-scan className="btn" onClick={() => void recordAttempt(item.key, true)}>
                        <Check className="h-5 w-5" aria-hidden="true" />
                        {t("correct")}
                      </button>
                      <button type="button" data-scan className="btn" onClick={() => void recordAttempt(item.key, false)}>
                        {t("review")}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="panel p-4 text-center text-sm text-muted-foreground">{t("nothingDue")}</p>
            )}
          </section>
        </div>
      ) : null}

      {mode === "camera" ? <CameraCapture onCapture={analyzePhoto} onCancel={() => setMode("home")} /> : null}

      {mode === "analyzing" && photo ? (
        <section className="panel overflow-hidden">
          <img src={photo} alt="" className="max-h-[42vh] w-full object-cover" />
          <p className="flex items-center gap-3 p-4 text-lg font-semibold" role="status">
            <span className="h-3 w-3 animate-pulse rounded-full bg-primary" aria-hidden="true" />
            {t("looking")}
          </p>
        </section>
      ) : null}

      {mode === "objects" && recognized && photo ? (
        <div className="grid gap-3">
          <section className="panel overflow-hidden">
            <img src={photo} alt="" className="max-h-[32vh] w-full object-cover" />
            <div className="p-3">
              <h2 className="text-lg font-bold">{t("chooseObject")}</h2>
              <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))" }}>
                {recognized.objects.map(object => (
                  <button key={object.label_en} type="button" data-scan className="tile" onClick={() => generateFromObject(object)}>
                    <ConceptIcon icon={object.icon} className="tile-icon" />
                    <span className="tile-label">{object[`label_${lang}` as "label_en"]}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
          <button type="button" data-scan className="btn btn-lg" onClick={() => setMode("camera")}>
            <Camera className="h-5 w-5" aria-hidden="true" />
            {t("retake")}
          </button>
        </div>
      ) : null}

      {mode === "doc" ? (
        <div className="grid gap-3">
          <button type="button" data-scan className="module-card min-h-[140px]" onClick={() => setMode("pageCamera")} style={{ color: "var(--module-learn)" }}>
            <Camera className="h-9 w-9" aria-hidden="true" />
            <span className="text-xl font-extrabold text-foreground">{t("uploadPage")}</span>
          </button>
          <label className="module-card relative min-h-[140px] cursor-pointer" style={{ color: "var(--module-learn)" }}>
            <input
              ref={pdfRef}
              type="file"
              accept="application/pdf,text/plain"
              aria-label={t("uploadPdf")}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={event => {
                void onPdf(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <FileText className="h-9 w-9" aria-hidden="true" />
            <span className="text-xl font-extrabold text-foreground">{t("uploadPdf")}</span>
          </label>
          <button type="button" data-scan className="module-card min-h-[140px]" onClick={() => setMode("text")} style={{ color: "var(--module-learn)" }}>
            <GraduationCap className="h-9 w-9" aria-hidden="true" />
            <span className="text-xl font-extrabold text-foreground">{t("pasteText")}</span>
          </button>
          <button type="button" data-scan className="btn btn-lg" onClick={() => setMode("home")}>
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            {t("back")}
          </button>
        </div>
      ) : null}

      {mode === "pageCamera" ? <CameraCapture onCapture={generateFromPage} onCancel={() => setMode("doc")} /> : null}

      {mode === "text" ? (
        <section className="panel p-4">
          <label htmlFor="lesson-text" className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
            {t("pasteHere")}
          </label>
          <textarea
            id="lesson-text"
            value={text}
            onChange={event => setText(event.target.value)}
            rows={9}
            className="mt-1 w-full rounded-xl border border-input bg-card p-3 text-base"
          />
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <button type="button" data-scan className="btn btn-primary btn-lg" onClick={generateFromText} disabled={text.trim().length < 40}>
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              {t("makeLesson")}
            </button>
            <button type="button" data-scan className="btn btn-lg" onClick={() => setMode("doc")}>
              {t("back")}
            </button>
          </div>
        </section>
      ) : null}

      {mode === "generating" || busy ? (
        <section className="panel flex flex-col items-center gap-3 p-8 text-center" role="status" aria-live="polite">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--module-learn)_14%,transparent)] text-[var(--module-learn)]">
            <Sparkles className="h-8 w-8 animate-pulse" aria-hidden="true" />
          </span>
          <p className="text-lg font-bold">{t("makingLesson")}</p>
          {sourceLabel ? <p className="text-sm text-muted-foreground">{sourceLabel}</p> : null}
          {waitingLong ? <p className="text-sm text-muted-foreground">{t("makingLessonLong")}</p> : null}
          <button type="button" data-scan className="btn btn-lg" onClick={cancelGeneration}>
            {t("back")}
          </button>
        </section>
      ) : null}
    </AppShell>
  );
}

/* ------------------------------- Lesson player ------------------------------- */

function LessonPlayer({ lesson, onExit, onAnother }: { lesson: SavedLesson; onExit: () => void; onAnother: () => void }) {
  const { t, lang, speakText, addConcept, allConcepts, recordAttempt, saveExplanation, recordLessonResult } = useApp();
  const [, navigate] = useLocation();
  const [step, setStep] = useState(0); // 0..sections.length-1 then example, then activities
  const [answerState, setAnswerState] = useState<{ choice: number | null; wrong: number[] }>({ choice: null, wrong: [] });
  const [savedWords, setSavedWords] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  // State updates are asynchronous, so rapid taps in one frame could all see an
  // empty choice. A ref closes that gap: one activity takes one answer.
  const answeredRef = useRef(false);
  const [extra, setExtra] = useState<{ style: "visual" | "audio"; text: string } | null>(null);
  const [extraError, setExtraError] = useState<string | null>(null);
  const explain = trpc.ai.explain.useMutation();
  // Lessons keep the language they were written in, even if the interface changes later.
  const lessonLang = lesson.lang;
  const totalSteps = lessonStepCount(lesson.sections.length, lesson.activities.length);
  const isSection = step < lesson.sections.length;
  const isExample = step === lesson.sections.length;
  const activityIndex = step - lesson.sections.length - 1;
  const activity = activityIndex >= 0 ? lesson.activities[activityIndex] : null;
  const finished = isFinished(step, totalSteps);
  const section = isSection ? lesson.sections[step] : null;

  useEffect(() => {
    setAnswerState({ choice: null, wrong: [] });
    answeredRef.current = false;
    setExtra(null);
    setExtraError(null);
  }, [step]);

  const speakCurrent = () => {
    if (section) void speakText(`${section.title}. ${section.body}`, lessonLang);
    else if (isExample) void speakText(lesson.example, lessonLang);
    else if (activity) void speakText(activity.question, lessonLang);
  };

  const saveVocabulary = async () => {
    for (const word of lesson.vocabulary) {
      if (allConcepts.some(c => c.labels.en.toLowerCase() === word.en.toLowerCase())) continue;
      const concept: Concept = {
        id: `learned-${word.en.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-3)}`,
        role: "noun",
        category: "learning",
        icon: word.icon || guessIcon(word.en),
        labels: { en: word.en, ml: word.ml, hi: word.hi },
        source: "learned",
        approved: true,
        createdAt: Date.now(),
      };
      await addConcept(concept);
    }
    for (const word of lesson.vocabulary) {
      await recordAttempt(`vocab:${word.en.toLowerCase()}`, true, "both");
    }
    setSavedWords(true);
    void speakText(t("savedWord"));
  };

  const chooseAnswer = (index: number) => {
    if (!activity) return;
    // One answer per activity. Without this guard, tapping the correct tile
    // again counted another correct answer and inflated the score.
    if (answerState.choice !== null || answeredRef.current) return;
    if (activity.options[index].correct) {
      answeredRef.current = true;
      setAnswerState({ choice: index, wrong: answerState.wrong });
      setCorrectCount(count => Math.min(lesson.activities.length, count + 1));
      void recordAttempt(`lesson:${lesson.id}`, true);
      void speakText(t("correct"));
    } else {
      // Tapping the same wrong tile again is not a new attempt; it only
      // inflated the recorded practice count and repeated the feedback.
      if (answerState.wrong.includes(index)) return;
      const wrong = [...answerState.wrong, index];
      setAnswerState({ choice: null, wrong });
      void recordAttempt(`lesson:${lesson.id}`, false);
      void speakText(t("notQuite"));
    }
  };

  const askAnotherExplanation = (style: "visual" | "audio") => {
    const term = section ? section.title : lesson.title;
    const previous = section ? section.body : lesson.example;
    setExtraError(null);
    explain.mutate(
      { term, lang: lessonLang, style, previous },
      {
        onSuccess: data => {
          if (!data?.text) {
            setExtraError(t("aiUnavailable"));
            return;
          }
          setExtra({ style, text: data.text });
          void saveExplanation(`lesson:${lesson.id}`, style, data.text);
          void speakText(data.text, lessonLang);
        },
        onError: err => setExtraError(err.message || t("aiUnavailable")),
      }
    );
  };

  useEffect(() => {
    if (!finished) return;
    void recordLessonResult({
      lessonId: lesson.id,
      correct: correctCount,
      total: lesson.activities.length,
      at: Date.now(),
      vocabularySaved: savedWords ? lesson.vocabulary.map(word => word.en) : [],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const correctIndex = activity?.options.findIndex(option => option.correct) ?? -1;

  return (
    <AppShell title={lesson.title} wide>
      <div className="mb-3 flex items-center gap-2">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {Array.from({ length: totalSteps }).map((_, index) => (
            <span key={index} className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-[var(--module-learn)]" : "bg-border"}`} />
          ))}
        </div>
        <span className="text-xs font-semibold text-muted-foreground" aria-live="polite">
          {Math.min(step + 1, totalSteps)} / {totalSteps}
        </span>
      </div>

      <div className="mb-3">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {lesson.source === "object" ? t("objectLesson") : lesson.source === "document" ? t("source") : t("aiLesson")}
        </p>
        <h1 className="text-2xl font-extrabold leading-tight">{lesson.title}</h1>
        {isSection || step === 0 ? <p className="mt-1 text-sm text-muted-foreground">{lesson.objective}</p> : null}
      </div>

      {!finished && (isSection || isExample) ? (
        <section className="panel p-5">
          <span className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--module-learn)_12%,transparent)] text-[var(--module-learn)]">
            <ConceptIcon icon={isSection ? section?.icon : "idea"} className="h-8 w-8" />
          </span>
          <h2 className="text-xl font-bold">{isSection ? section?.title : t("example")}</h2>
          <p className="mt-2 text-lg leading-relaxed" lang={lessonLang}>
            {isSection ? section?.body : lesson.example}
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <button type="button" data-scan className="btn btn-lg w-full" onClick={speakCurrent}>
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              {t("listenAgain")}
            </button>
            <button type="button" data-scan className="btn btn-lg" onClick={() => askAnotherExplanation("visual")} disabled={explain.isPending}>
              {t("visualExplanation")}
            </button>
            <button type="button" data-scan className="btn btn-lg" onClick={() => askAnotherExplanation("audio")} disabled={explain.isPending}>
              {t("audioExplanation")}
            </button>
          </div>
          {extra ? (
            <div className="mt-3 rounded-xl bg-accent p-3" role="status" aria-live="polite">
              <p className="text-base font-medium text-accent-foreground" lang={lessonLang}>{extra.text}</p>
            </div>
          ) : null}
          {extraError ? <p className="mt-2 text-sm text-destructive" role="alert">{extraError}</p> : null}
        </section>
      ) : null}

      {activity ? (
        <section className="panel p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("checkAnswer")}</p>
          <h2 className="mt-1 text-xl font-bold" lang={lessonLang}>{activity.question}</h2>
          <button type="button" data-scan className="btn mt-2" onClick={speakCurrent}>
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            {t("listenAgain")}
          </button>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {activity.options.map((option, index) => {
              const correct = answerState.choice === index;
              const wrong = answerState.wrong.includes(index);
              const reveal = (wrong && answerState.wrong.length >= 2 && index === correctIndex) || correct;
              return (
                <button
                  key={index}
                  type="button"
                  data-scan
                  onClick={() => chooseAnswer(index)}
                  className={`tile ${correct ? "tile-selected" : ""}`}
                  style={{ borderStyle: wrong && !reveal ? "dashed" : undefined, borderColor: reveal ? "var(--primary)" : undefined }}
                  aria-label={`${option.label}${wrong && !reveal ? ` — ${t("notQuite")}` : ""}`}
                >
                  <ConceptIcon icon={option.icon} className="tile-icon" />
                  <span className="tile-label" lang={lessonLang}>{option.label}</span>
                  {wrong && !reveal ? <X className="h-5 w-5 text-muted-foreground" aria-hidden="true" /> : null}
                  {reveal ? <Check className="h-5 w-5 text-primary" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
          {answerState.choice !== null ? (
            <div className="mt-3 rounded-xl bg-accent p-3" role="status" aria-live="polite">
              <p className="font-semibold text-accent-foreground">{activity.explanation}</p>
            </div>
          ) : answerState.wrong.length ? (
            <div className="mt-3 rounded-xl bg-muted p-3" role="status" aria-live="polite">
              <p className="text-sm font-medium">{t("notQuite")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" data-scan className="btn" onClick={() => setStep(previousStep(step))}>
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  {t("listenAgain")}
                </button>
                <button type="button" data-scan className="btn" onClick={speakCurrent}>
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                  {t("repeat")}
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {finished ? (
        <section className="panel p-6 text-center">
          <span className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--module-learn)_14%,transparent)] text-[var(--module-learn)]">
            <Check className="h-8 w-8" aria-hidden="true" />
          </span>
          <h2 className="text-2xl font-extrabold">{t("finishedLesson")}</h2>
          {lesson.vocabulary.length ? (
            <>
              <p className="mt-2 text-sm text-muted-foreground">{t("saveWords")}</p>
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                {lesson.vocabulary.map(word => (
                  <span key={word.en} className="chip">
                    <ConceptIcon icon={word.icon} className="h-4 w-4" />
                    {word[lessonLang]}
                  </span>
                ))}
              </div>
            </>
          ) : null}
          <div className="mt-4 grid gap-2">
            {lesson.vocabulary.length ? (
              <button type="button" data-scan className="btn btn-primary btn-lg" onClick={saveVocabulary} disabled={savedWords}>
                {savedWords ? <Check className="h-5 w-5" aria-hidden="true" /> : <Sparkles className="h-5 w-5" aria-hidden="true" />}
                {savedWords ? t("savedWord") : t("saveWords")}
              </button>
            ) : null}
            <button type="button" data-scan className="btn btn-lg" onClick={() => navigate("/speak")}>
              {t("useInSpeak")}
            </button>
            <button type="button" data-scan className="btn btn-lg" onClick={onAnother}>
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
              {t("anotherLesson")}
            </button>
            <button type="button" data-scan className="btn btn-ghost" onClick={onExit}>
              {t("back")}
            </button>
          </div>
        </section>
      ) : null}

      {!finished ? (
        <div className="mt-3 flex gap-2">
          <button type="button" data-scan className="btn flex-1" onClick={() => setStep(previousStep(step))} disabled={step === 0}>
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            {t("prev")}
          </button>
          <button type="button" data-scan className="btn btn-primary flex-1" onClick={() => setStep(nextStep(step, totalSteps))}>
            {t("next")}
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </AppShell>
  );
}
