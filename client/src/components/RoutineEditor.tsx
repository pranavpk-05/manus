import { ArrowDown, ArrowLeft, ArrowUp, Check, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { AppShell } from "./AppShell";
import { ConceptIcon } from "./ConceptIcon";
import { fileToDataUrl } from "../lib/image";
import type { Labels, Lang, Routine, RoutineStep } from "../lib/types";
import { useApp } from "../state/AppState";

function emptyStep(index: number): RoutineStep {
  return {
    id: `step-${Date.now().toString(36)}-${index}`,
    text: { en: "", ml: "", hi: "" },
    icon: "idea",
  };
}

/**
 * Review and editing before a routine is saved. Every step keeps its own photo
 * and its own text in each language; the person can add, remove and reorder
 * steps. Nothing is saved until "Save routine" is pressed.
 */
export function RoutineEditor({
  routine,
  onSave,
  onCancel,
}: {
  routine: Routine;
  onSave: (routine: Routine) => Promise<void>;
  onCancel: () => void;
}) {
  const { t, lang, outLang } = useApp();
  const [draft, setDraft] = useState<Routine>(() => ({ ...routine, steps: routine.steps.map(step => ({ ...step, text: { ...step.text } })) }));
  const [saving, setSaving] = useState(false);

  const updateStep = (index: number, patch: Partial<RoutineStep>) => {
    setDraft(prev => ({
      ...prev,
      steps: prev.steps.map((step, i) => (i === index ? { ...step, ...patch } : step)),
    }));
  };

  const setText = (index: number, language: Lang, value: string) => {
    setDraft(prev => ({
      ...prev,
      steps: prev.steps.map((step, i) => (i === index ? { ...step, text: { ...step.text, [language]: value } } : step)),
    }));
  };

  const move = (index: number, delta: number) => {
    setDraft(prev => {
      const target = index + delta;
      if (target < 0 || target >= prev.steps.length) return prev;
      const steps = [...prev.steps];
      const [moved] = steps.splice(index, 1);
      steps.splice(target, 0, moved);
      return { ...prev, steps };
    });
  };

  const addPhoto = async (index: number, file: File | undefined) => {
    if (!file) return;
    try {
      const photo = await fileToDataUrl(file, 900);
      updateStep(index, { photo });
    } catch {
      // Leave the step unchanged; the file simply was not readable.
    }
  };

  const save = async () => {
    const steps = draft.steps.filter(step => (step.text[lang] || step.text.en).trim().length > 0);
    if (!steps.length) return;
    setSaving(true);
    await onSave({
      ...draft,
      title: draft.title.trim() || t("dailyRoutines"),
      steps,
      source: "personal",
      updatedAt: Date.now(),
    });
    setSaving(false);
  };

  return (
    <AppShell title={t("editRoutine")} wide>
      <div className="grid gap-3">
        <section className="panel p-4">
          <label htmlFor="routine-title" className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
            {t("routineName")}
          </label>
          <input
            id="routine-title"
            type="text"
            value={draft.title}
            onChange={event => setDraft(prev => ({ ...prev, title: event.target.value }))}
            className="mt-1 w-full rounded-xl border border-input bg-card px-3 py-3 text-lg"
          />
          <p className="mt-2 text-sm text-muted-foreground">{t("routineEditHelp")}</p>
        </section>

        {draft.steps.map((step, index) => (
          <section key={step.id} className="panel p-4">
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold">{index + 1}</span>
              <ConceptIcon icon={step.icon} className="h-8 w-8" />
              <div className="ml-auto flex gap-1">
                <button type="button" data-scan className="btn btn-ghost" onClick={() => move(index, -1)} disabled={index === 0} aria-label={t("moveUp")}>
                  <ArrowUp className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-scan
                  className="btn btn-ghost"
                  onClick={() => move(index, 1)}
                  disabled={index === draft.steps.length - 1}
                  aria-label={t("moveDown")}
                >
                  <ArrowDown className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-scan
                  className="btn btn-ghost"
                  onClick={() => setDraft(prev => ({ ...prev, steps: prev.steps.filter((_, i) => i !== index) }))}
                  aria-label={t("deleteStep")}
                >
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <label htmlFor={`step-${step.id}`} className="mt-3 block text-sm font-semibold">
              {t("stepText")} ({lang.toUpperCase()})
            </label>
            <textarea
              id={`step-${step.id}`}
              value={step.text[lang] ?? ""}
              onChange={event => setText(index, lang, event.target.value)}
              rows={2}
              className="mt-1 w-full rounded-xl border border-input bg-card p-3 text-base"
              lang={lang}
            />
            {step.text.en.trim() && lang !== "en" ? (
              <p className="mt-1 text-xs text-muted-foreground" lang="en">
                English: {step.text.en}
              </p>
            ) : null}
            <details className="mt-2">
              <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">{t("otherLanguages")}</summary>
              <div className="mt-2 grid gap-2">
                {(["en", "ml", "hi"] as Lang[])
                  .filter(language => language !== lang)
                  .map(language => (
                    <label key={language} className="text-sm">
                      <span className="font-semibold">{language.toUpperCase()}</span>
                      <input
                        type="text"
                        value={step.text[language] ?? ""}
                        onChange={event => setText(index, language, event.target.value)}
                        className="mt-1 w-full rounded-lg border border-input bg-card px-3 py-2"
                        lang={language}
                      />
                    </label>
                  ))}
              </div>
            </details>

            <div className="mt-3 flex items-center gap-2">
              {step.photo ? <img src={step.photo} alt="" className="h-16 w-16 rounded-lg object-cover" /> : null}
              <label className="btn cursor-pointer">
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
                {step.photo ? t("changePhoto") : t("addPhoto")}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={event => {
                    void addPhoto(index, event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
              {step.photo ? (
                <button type="button" data-scan className="btn btn-ghost" onClick={() => updateStep(index, { photo: undefined })}>
                  {t("removePhoto")}
                </button>
              ) : null}
            </div>
          </section>
        ))}

        <button
          type="button"
          data-scan
          className="btn btn-lg"
          onClick={() => setDraft(prev => ({ ...prev, steps: [...prev.steps, emptyStep(prev.steps.length)] }))}
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          {t("addStep")}
        </button>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            data-scan
            className="btn btn-primary btn-lg"
            onClick={() => void save()}
            disabled={saving || !draft.steps.some(step => (step.text[lang] || step.text.en).trim())}
          >
            <Check className="h-5 w-5" aria-hidden="true" />
            {saving ? t("saving") : t("saveRoutine")}
          </button>
          <button type="button" data-scan className="btn btn-lg" onClick={onCancel}>
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            {t("back")}
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("outputLanguage")}: {outLang.toUpperCase()}
        </p>
      </div>
    </AppShell>
  );
}
