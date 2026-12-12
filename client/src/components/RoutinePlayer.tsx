import { ArrowLeft, ArrowRight, Check, HelpCircle, Pencil, RotateCcw, SkipForward, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "./AppShell";
import { ConceptIcon } from "./ConceptIcon";
import { isLastRoutineStep, nextRoutineStep, previousRoutineStep, stepText } from "../lib/routines";
import type { Routine } from "../lib/types";
import { useApp } from "../state/AppState";

/**
 * Step-by-step player. Back, Next, Skip and Repeat are always visible, the
 * current step can be spoken in the output language, and every step is stored
 * on the device so the routine works without a connection.
 */
export function RoutinePlayer({ routine, onExit, onEdit }: { routine: Routine; onExit: () => void; onEdit: () => void }) {
  const { t, lang, outLang, settings, speakText } = useApp();
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [spoken, setSpoken] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const step = routine.steps[index];
  const total = routine.steps.length;
  const text = step ? stepText(step, lang) : "";
  const speakTextForStep = step ? stepText(step, outLang) : "";

  useEffect(() => {
    setSpoken(false);
    if (!settings.audioGuidance || !step) return;
    const timer = window.setTimeout(() => {
      void speakText(stepText(step, outLang));
      setSpoken(true);
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, settings.audioGuidance]);

  const goNext = (skip: boolean) => {
    if (!step) return;
    if (skip) setSkipped(prev => (prev.includes(step.id) ? prev : [...prev, step.id]));
    if (isLastRoutineStep(index, total)) {
      setFinished(true);
      return;
    }
    setIndex(nextRoutineStep(index, total));
  };

  const restart = () => {
    setIndex(0);
    setSkipped([]);
    setFinished(false);
  };

  const returnTo = (stepId: string) => {
    const target = routine.steps.findIndex(item => item.id === stepId);
    if (target < 0) return;
    setSkipped(prev => prev.filter(id => id !== stepId));
    setIndex(target);
    setFinished(false);
  };

  if (finished) {
    return (
      <AppShell title={routine.title} wide>
        <section className="panel p-6 text-center">
          <span className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--module-learn)_14%,transparent)] text-[var(--module-learn)]">
            <Check className="h-8 w-8" aria-hidden="true" />
          </span>
          <h2 className="text-2xl font-extrabold">{t("routineFinished")}</h2>
          <p className="mt-2 text-base text-muted-foreground">
            {t("routineFinishedHelp")} · {total} {t("steps")}
            {skipped.length ? ` · ${skipped.length} ${t("skipped")}` : ""}
          </p>
          {skipped.length ? (
            <div className="mt-3 text-left">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("skippedSteps")}</h3>
              <ul className="mt-1 grid gap-1">
                {routine.steps
                  .filter(item => skipped.includes(item.id))
                  .map(item => (
                    <li key={item.id}>
                      <button type="button" data-scan className="btn w-full justify-start text-left" onClick={() => returnTo(item.id)}>
                        {stepText(item, lang)} · {t("returnToStep")}
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}
          <div className="mt-4 grid gap-2">
            <button type="button" data-scan className="btn btn-primary btn-lg" onClick={restart}>
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              {t("startAgain")}
            </button>
            <button type="button" data-scan className="btn btn-lg" onClick={onEdit}>
              <Pencil className="h-5 w-5" aria-hidden="true" />
              {t("editRoutine")}
            </button>
            <button type="button" data-scan className="btn btn-ghost" onClick={onExit}>
              {t("done")}
            </button>
          </div>
        </section>
      </AppShell>
    );
  }

  if (!step) {
    return (
      <AppShell title={routine.title} wide>
        <p className="panel p-4 text-center text-sm text-muted-foreground">{t("noRoutineSteps")}</p>
      </AppShell>
    );
  }

  return (
    <AppShell title={routine.title} wide>
      <div className="mb-3 flex items-center gap-2">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {routine.steps.map((item, i) => (
            <span key={item.id} className={`h-1.5 flex-1 rounded-full ${i <= index ? "bg-[var(--module-learn)]" : "bg-border"}`} />
          ))}
        </div>
        <span className="text-xs font-semibold text-muted-foreground" aria-live="polite">
          {index + 1} / {total}
        </span>
      </div>

      <section className="panel overflow-hidden">
        {step.photo ? (
          <img src={step.photo} alt="" className="max-h-[40vh] w-full object-contain bg-muted" />
        ) : (
          <div className="flex h-40 items-center justify-center bg-muted">
            <ConceptIcon icon={step.icon} className="h-24 w-24" />
          </div>
        )}
        <div className="p-5">
          <p className="text-2xl font-extrabold leading-snug" lang={lang}>
            {text}
          </p>
          {outLang !== lang ? (
            <p className="mt-2 text-base text-muted-foreground" lang={outLang}>
              {speakTextForStep}
            </p>
          ) : null}
          <button type="button" data-scan className="btn mt-3" onClick={() => void speakText(speakTextForStep)}>
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            {t("repeat")}
          </button>
          {spoken ? <span className="sr-only" role="status">{t("spoken")}</span> : null}
        </div>
      </section>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" data-scan className="btn btn-lg" onClick={() => setIndex(previousRoutineStep(index))} disabled={index === 0}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          {t("prev")}
        </button>
        <button type="button" data-scan className="btn btn-primary btn-lg" onClick={() => goNext(false)}>
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
          {isLastRoutineStep(index, total) ? t("finished") : t("next")}
        </button>
        <button type="button" data-scan className="btn btn-lg" onClick={() => goNext(true)}>
          <SkipForward className="h-5 w-5" aria-hidden="true" />
          {t("skip")}
        </button>
        <button type="button" data-scan className="btn btn-lg" onClick={() => void speakText(speakTextForStep)}>
          <Volume2 className="h-5 w-5" aria-hidden="true" />
          {t("repeat")}
        </button>
      </div>

      <details className="panel mt-2 p-3" open={helpOpen} onToggle={event => setHelpOpen((event.target as HTMLDetailsElement).open)}>
        <summary className="cursor-pointer text-sm font-bold">{t("cantFind")}</summary>
        <p className="mt-1 text-sm text-muted-foreground">{t("cantFindHelp")}</p>
        <div className="mt-2 grid gap-2">
          <button
            type="button"
            data-scan
            className="btn"
            onClick={() => {
              void speakText(speakTextForStep);
            }}
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            {t("showMeWhere")}
          </button>
          <button type="button" data-scan className="btn" onClick={() => void speakText(t("askHelpPhrase"))}>
            <HelpCircle className="h-5 w-5" aria-hidden="true" />
            {t("askSomeone")}
          </button>
          <button type="button" data-scan className="btn" onClick={() => goNext(true)}>
            <SkipForward className="h-5 w-5" aria-hidden="true" />
            {t("findLater")}
          </button>
        </div>
      </details>

      <button type="button" data-scan className="btn btn-ghost mt-2 w-full" onClick={onExit}>
        {t("back")}
      </button>
    </AppShell>
  );
}
