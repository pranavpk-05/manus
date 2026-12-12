import { BookOpen, Camera, Check, ImagePlus, Map, RotateCcw, Save, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useLocation } from "wouter";
import { AppShell } from "../components/AppShell";
import { CameraCapture } from "../components/CameraCapture";
import { ConceptIcon } from "../components/ConceptIcon";
import { MessagePreview } from "../components/MessagePreview";
import { SceneBoard } from "../components/SceneBoard";
import { fileToDataUrl } from "../lib/image";
import { normalizeBox } from "../lib/scene";
import { trpc } from "../lib/trpc";
import type { Concept, MessageOption, RecognizeResult, RecognizedObject, SavedScene, SceneHotspot } from "../lib/types";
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

type Stage = "start" | "camera" | "analyzing" | "result" | "error" | "sceneCamera" | "sceneAnalyzing" | "sceneEdit" | "sceneView";

export default function Show() {
  const { t, lang, outLang, announce, addConcept, speakText, scenes, addScene, removeScene } = useApp();
  const [, navigate] = useLocation();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const sceneFileRef = useRef<HTMLInputElement | null>(null);
  const [stage, setStage] = useState<Stage>("start");
  const [photo, setPhoto] = useState<string | null>(null);
  const [result, setResult] = useState<RecognizeResult | null>(null);
  const [chosen, setChosen] = useState<RecognizedObject | null>(null);
  const [pending, setPending] = useState<MessageOption | null>(null);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scenePhoto, setScenePhoto] = useState<string | null>(null);
  const [sceneDraft, setSceneDraft] = useState<SceneHotspot[]>([]);
  const [activeScene, setActiveScene] = useState<SavedScene | null>(null);

  const recognize = trpc.ai.recognize.useMutation();
  const scene = trpc.ai.scene.useMutation();
  // Photo analysis replies can arrive out of order; only the newest counts.
  const analyzeSeq = useRef(0);
  const sceneSeq = useRef(0);

  const analyze = (dataUrl: string) => {
    const seq = ++analyzeSeq.current;
    setPhoto(dataUrl);
    setStage("analyzing");
    setError(null);
    setSavedLabel(null);
    setPending(null);
    recognize.mutate(
      { image: dataUrl, lang: outLang },
      {
        onSuccess: data => {
          if (seq !== analyzeSeq.current) return;
          if (!data) {
            setError(t("aiUnavailable"));
            setStage("error");
            return;
          }
          setResult(data);
          setChosen(data.objects[0] ?? null);
          setStage("result");
        },
        onError: err => {
          if (seq !== analyzeSeq.current) return;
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

  const analyzeScene = (dataUrl: string) => {
    const seq = ++sceneSeq.current;
    setScenePhoto(dataUrl);
    setStage("sceneAnalyzing");
    setError(null);
    scene.mutate(
      { image: dataUrl, lang: outLang },
      {
        onSuccess: data => {
          if (seq !== sceneSeq.current) return;
          const hotspots: SceneHotspot[] = (data?.hotspots ?? []).map((spot, index) => ({
            id: `ai-${Date.now().toString(36)}-${index}`,
            ...normalizeBox(spot.box),
            label_en: spot.label_en,
            label_ml: spot.label_ml,
            label_hi: spot.label_hi,
            icon: spot.icon,
            options: spot.options,
          }));
          setSceneDraft(hotspots);
          setStage("sceneEdit");
        },
        onError: err => {
          if (seq !== sceneSeq.current) return;
          // Manual correction is always available, so a failure opens an empty editor.
          setSceneDraft([]);
          setError(err.message || t("aiUnavailable"));
          setStage("sceneEdit");
        },
      }
    );
  };

  const chooseSceneUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      analyzeScene(await fileToDataUrl(file));
    } catch {
      setError(t("aiUnavailable"));
      setStage("sceneEdit");
    }
  };

  const reset = () => {
    setStage("start");
    setPhoto(null);
    setResult(null);
    setChosen(null);
    setSavedLabel(null);
    setPending(null);
    setError(null);
    setActiveScene(null);
    setScenePhoto(null);
    setSceneDraft([]);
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

  const options = chosen?.options?.length ? chosen.options : (result?.options ?? []);

  return (
    <AppShell title={t("show")} wide>
      <h1 className="sr-only">{t("show")}</h1>
      {stage === "start" ? (
        <div className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" data-scan onClick={() => setStage("camera")} className="module-card min-h-[200px] justify-center" style={{ color: "var(--module-show)" }}>
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--module-show)_14%,white)]">
                <Camera className="h-8 w-8" strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="text-xl font-extrabold text-foreground">{t("objectMode")}</span>
              <span className="text-base text-muted-foreground">{t("cameraHint")}</span>
            </button>
            <label className="module-card relative min-h-[200px] cursor-pointer justify-center" style={{ color: "var(--module-show)" }}>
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
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--module-show)_14%,white)]">
                <ImagePlus className="h-8 w-8" strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="text-xl font-extrabold text-foreground">{t("choosePhoto")}</span>
              <span className="text-base text-muted-foreground">{t("uploadHint")}</span>
            </label>
          </div>

          <section className="panel p-4">
            <h2 className="text-lg font-bold">{t("sceneMode")}</h2>
            <p className="text-sm text-muted-foreground">{t("sceneHint")}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <button type="button" data-scan className="btn btn-lg" onClick={() => setStage("sceneCamera")}>
                <Camera className="h-5 w-5" aria-hidden="true" />
                {t("buildScene")}
              </button>
              <label className="btn btn-lg relative cursor-pointer">
                <input
                  ref={sceneFileRef}
                  type="file"
                  accept="image/*"
                  aria-label={t("buildScene")}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  onChange={event => {
                    void chooseSceneUpload(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
                {t("choosePhoto")}
              </label>
            </div>
          </section>

          <section aria-label={t("scenes")}>
            <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("scenes")}</h2>
            {scenes.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {scenes.map(saved => (
                  <div key={saved.id} className="panel flex items-center gap-2 p-2">
                    <button
                      type="button"
                      data-scan
                      className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1 text-left hover:bg-accent"
                      onClick={() => {
                        setActiveScene(saved);
                        setStage("sceneView");
                      }}
                    >
                      <img src={saved.photo} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                      <span className="min-w-0">
                        <span className="block truncate text-base font-semibold">{saved.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {saved.hotspots.length} {t("thingsSaved")}
                        </span>
                      </span>
                      <Map className="ml-auto h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                    <button type="button" data-scan className="btn btn-ghost" aria-label={`${t("removeScene")}: ${saved.name}`} onClick={() => void removeScene(saved.id)}>
                      <Trash2 className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="panel p-4 text-center text-sm text-muted-foreground">{t("noScenesYet")}</p>
            )}
          </section>

          <div className="panel flex items-center gap-3 p-3">
            <ConceptIcon icon="idea" className="h-6 w-6 shrink-0 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{t("photoPrivacy")}</p>
          </div>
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
            <img src={photo ?? undefined} alt="" className="max-h-[30vh] w-full object-cover" />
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
                        setPending(null);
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

          {pending ? (
            <MessagePreview
              option={pending}
              lang={outLang}
              onConfirm={text => {
                announce(text);
                setPending(null);
              }}
              onCancel={() => setPending(null)}
            />
          ) : (
            <section aria-label={t("whatSay")}>
              <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {t("whatSay")} · {chosen?.[`label_${lang}` as "label_en"] ?? ""}
              </h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {options.map((option, index) => (
                  <button key={index} type="button" data-scan onClick={() => setPending(option)} className="tile min-h-[64px]">
                    <ConceptIcon icon={option.icon} className="h-7 w-7" />
                    <span className="tile-label" lang={outLang}>{option[`text_${outLang}` as "text_en"]}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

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

      {stage === "sceneCamera" ? <CameraCapture onCapture={analyzeScene} onCancel={() => setStage("start")} /> : null}

      {stage === "sceneAnalyzing" && scenePhoto ? (
        <section className="panel overflow-hidden">
          <img src={scenePhoto} alt="" className="max-h-[46vh] w-full object-cover" />
          <p className="flex items-center gap-3 p-4 text-lg font-semibold" role="status" aria-live="polite">
            <span className="h-3 w-3 animate-pulse rounded-full bg-primary" aria-hidden="true" />
            {t("looking")}
          </p>
        </section>
      ) : null}

      {stage === "sceneEdit" && scenePhoto ? (
        <>
          {error ? (
            <p className="panel mb-3 p-3 text-sm" role="status">
              {error}
            </p>
          ) : null}
          <SceneBoard
            photo={scenePhoto}
            initialHotspots={sceneDraft}
            editable
            onExit={() => setStage("start")}
            onSave={async (name, hotspots) => {
              const saved: SavedScene = {
                id: `scene-${Date.now().toString(36)}`,
                name,
                photo: scenePhoto,
                hotspots,
                lang: outLang,
                createdAt: Date.now(),
              };
              await addScene(saved);
              setActiveScene(saved);
              setStage("sceneView");
            }}
          />
        </>
      ) : null}

      {stage === "sceneView" && activeScene ? (
        <SceneBoard
          photo={activeScene.photo}
          initialHotspots={activeScene.hotspots}
          initialName={activeScene.name}
          onExit={() => setStage("start")}
        />
      ) : null}
    </AppShell>
  );
}
