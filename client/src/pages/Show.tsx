import { BookOpen, Camera, Check, ImagePlus, RotateCcw, Save } from "lucide-react";
import { useRef, useState } from "react";
import { useLocation } from "wouter";
import { AppShell } from "../components/AppShell";
import { CameraCapture } from "../components/CameraCapture";
import { ConceptIcon } from "../components/ConceptIcon";
import { OptionTile } from "../components/Tiles";
import { fileToDataUrl } from "../lib/image";
import { trpc } from "../lib/trpc";
import type { Concept, RecognizeResult, RecognizedObject } from "../lib/types";
import { useApp } from "../state/AppState";

const CATEGORY_MAP: Record<RecognizedObject["category"], Concept["category"]> = {
  object: "things",
  food: "food",
  person: "people",
  place: "places",
  activity: "activities",
  body: "body",
  clothing: "things",
  learning: "learning",
};

export default function Show() {
  const { t, lang, outLang, announce, addConcept, speakText } = useApp();
  const [, navigate] = useLocation();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [stage, setStage] = useState<"start" | "camera" | "analyzing" | "result" | "error">("start");
  const [photo, setPhoto] = useState<string | null>(null);
  const [result, setResult] = useState<RecognizeResult | null>(null);
  const [chosen, setChosen] = useState<RecognizedObject | null>(null);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recognize = trpc.ai.recognize.useMutation();

  const analyze = (dataUrl: string) => {
    setPhoto(dataUrl);
    setStage("analyzing");
    setError(null);
    setSavedLabel(null);
    recognize.mutate(
      { image: dataUrl, lang: outLang },
      {
        onSuccess: data => {
          if (!data) {
            setError(t("aiUnavailable"));
            setStage("error");
            return;
          }
          setResult(data);
          setChosen(data.objects[0] ?? null);
          setStage("result");
          const first = data.objects[0];
          void speakText((first ? first[`label_${outLang}` as "label_en"] : "") || data.options[0]?.[`text_${outLang}` as "text_en"] || "");
        },
        onError: err => {
          setError(err.message || t("aiUnavailable"));
          setStage("error");
        },
      }
    );
  };

  const chooseUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      analyze(await fileToDataUrl(file));
    } catch {
      setError(t("aiUnavailable"));
      setStage("error");
    }
  };

  const reset = () => {
    setStage("start");
    setPhoto(null);
    setResult(null);
    setChosen(null);
    setSavedLabel(null);
    setError(null);
  };

  const saveWord = async () => {
    if (!chosen) return;
    const id = `custom-${chosen.label_en.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-4)}`;
    const concept: Concept = {
      id,
      role: "noun",
      category: CATEGORY_MAP[chosen.category] ?? "things",
      icon: chosen.icon,
      labels: { en: chosen.label_en, ml: chosen.label_ml, hi: chosen.label_hi },
      photo: photo ?? undefined,
      source: "custom",
      approved: true,
      createdAt: Date.now(),
    };
    await addConcept(concept);
    setSavedLabel(chosen.label_en);
  };

  return (
    <AppShell title={t("show")} wide>
      {stage === "start" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            data-scan
            onClick={() => setStage("camera")}
            className="module-card min-h-[220px] justify-center"
            style={{ color: "var(--module-show)" }}
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--module-show)_14%,white)]">
              <Camera className="h-9 w-9" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="text-2xl font-extrabold text-foreground">{t("takePhoto")}</span>
            <span className="text-base text-muted-foreground">{t("cameraHint")}</span>
          </button>
          <label
            className="module-card relative min-h-[220px] cursor-pointer justify-center"
            style={{ color: "var(--module-show)" }}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              aria-label={t("choosePhoto")}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={event => {
                void chooseUpload(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--module-show)_14%,white)]">
              <ImagePlus className="h-9 w-9" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="text-2xl font-extrabold text-foreground">{t("choosePhoto")}</span>
            <span className="text-base text-muted-foreground">{t("uploadHint")}</span>
          </label>
        </div>
      ) : null}

      {stage === "camera" ? <CameraCapture onCapture={analyze} onCancel={reset} /> : null}

      {stage === "analyzing" && photo ? (
        <section className="panel overflow-hidden">
          <img src={photo} alt="" className="max-h-[46vh] w-full object-cover" />
          <p className="flex items-center gap-3 p-4 text-lg font-semibold" role="status" aria-live="polite">
            <span className="h-3 w-3 animate-pulse rounded-full bg-primary" aria-hidden="true" />
            {t("looking")}
          </p>
        </section>
      ) : null}

      {stage === "error" ? (
        <section className="panel p-5">
          <h2 className="text-xl font-bold">{t("aiUnavailable")}</h2>
          <p className="mt-1 text-base text-muted-foreground" role="status">{error}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button type="button" data-scan className="btn btn-lg" onClick={photo ? () => analyze(photo) : reset}>
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              {t("tryAgain")}
            </button>
            <button type="button" data-scan className="btn btn-lg btn-primary" onClick={() => navigate("/speak")}>
              {t("showBoard")}
            </button>
          </div>
        </section>
      ) : null}

      {stage === "result" && result ? (
        <div className="grid gap-3">
          <section className="panel overflow-hidden">
            <img src={photo ?? undefined} alt="" className="max-h-[34vh] w-full object-cover" />
            <div className="p-3">
              <p className="text-sm text-muted-foreground" lang="en">{result.description}</p>
              <h2 className="mt-2 text-lg font-bold">{t("chooseObject")}</h2>
              <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))" }}>
                {result.objects.map(object => {
                  const selected = chosen?.label_en === object.label_en;
                  return (
                    <button
                      key={object.label_en}
                      type="button"
                      data-scan
                      aria-pressed={selected}
                      onClick={() => {
                        setChosen(object);
                        void speakText(object[`label_${outLang}` as "label_en"]);
                      }}
                      className={`tile ${selected ? "tile-selected" : ""}`}
                    >
                      <ConceptIcon icon={object.icon} className="tile-icon" />
                      <span className="tile-label">{object[`label_${lang}` as "label_en"]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section aria-label={t("whatSay")}>
            <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("whatSay")}</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {result.options.map((option, index) => (
                <OptionTile key={index} option={option} lang={outLang} onSelect={chosenOption => announce(chosenOption[`text_${outLang}` as "text_en"])} />
              ))}
            </div>
          </section>

          <section className="grid gap-2 sm:grid-cols-3">
            <button type="button" data-scan className="btn btn-lg" onClick={() => navigate("/speak")}>
              {t("showBoard")}
            </button>
            <button
              type="button"
              data-scan
              className="btn btn-lg"
              onClick={() => {
                if (!chosen) return;
                window.sessionStorage.setItem("express:learn-object", chosen.label_en);
                navigate("/learn");
              }}
              disabled={!chosen}
            >
              <BookOpen className="h-5 w-5" aria-hidden="true" />
              {t("learnAbout")}
            </button>
            <button type="button" data-scan className="btn btn-lg btn-primary" onClick={saveWord} disabled={!chosen || savedLabel === chosen.label_en}>
              {savedLabel === chosen?.label_en ? <Check className="h-5 w-5" aria-hidden="true" /> : <Save className="h-5 w-5" aria-hidden="true" />}
              {savedLabel === chosen?.label_en ? t("savedWord") : t("saveWord")}
            </button>
          </section>
          <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
            {savedLabel ? `${savedLabel} — ${t("savedWord")}. ${t("findInBoard")}` : ""}
          </p>

          <button type="button" data-scan className="btn btn-lg" onClick={reset}>
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
            {t("retake")}
          </button>
        </div>
      ) : null}

      {stage === "start" ? (
        <div className="panel mt-3 flex items-center gap-3 p-3">
          <ConceptIcon icon="idea" className="h-6 w-6 shrink-0 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {t("photoPrivacy")}
          </p>
        </div>
      ) : null}
    </AppShell>
  );
}
