import { Camera, Check, Plus, Square, Trash2, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { classifyGesture, normalizeHand, stableGesture, thresholdFromSamples, type GestureMatch, type GestureSample } from "../lib/gesture";
import type { GestureDefinition, GestureProfile } from "../lib/types";
import { useApp } from "../state/AppState";

type Status = "idle" | "loading" | "ready" | "error";

const SAMPLES_PER_GESTURE = 6;
const SAMPLE_SPACING_MS = 280;

/**
 * Personal gestures, entirely on this device. MediaPipe finds the hand; a
 * nearest-sample classifier trained on the person's own recordings decides
 * whether a movement matches a known gesture. Unknown or ambiguous movements
 * are rejected. Nothing is spoken until the person confirms the match.
 */
export function GesturePanel() {
  const { t, lang, outLang, allConcepts, announce, gestureProfile, saveGestures, settings, logInteraction } = useApp();
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [name, setName] = useState("");
  const [phrase, setPhrase] = useState("");
  const [conceptId, setConceptId] = useState("");
  const [recording, setRecording] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [candidate, setCandidate] = useState<GestureMatch | null>(null);
  const [lastSeen, setLastSeen] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const historyRef = useRef<(string | null)[]>([]);
  const cooldownRef = useRef(0);
  const recordingRef = useRef<GestureDefinition | null>(null);
  const profileRef = useRef<GestureProfile | null>(gestureProfile);
  const candidateRef = useRef<GestureMatch | null>(null);
  const lastSampleAtRef = useRef(0);
  profileRef.current = gestureProfile;
  candidateRef.current = candidate;

  const samples: GestureSample[] = (gestureProfile?.gestures ?? []).flatMap(gesture =>
    gesture.samples.map((features, index) => ({ gestureId: gesture.id, name: gesture.name, phrase: gesture.phrase, features }))
  );

  const stopCamera = () => {
    window.cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setLive(false);
    setRecording(null);
    recordingRef.current = null;
    setCandidate(null);
  };

  useEffect(() => stopCamera, []);

  const ensureLandmarker = async (): Promise<HandLandmarker | null> => {
    if (landmarkerRef.current) return landmarkerRef.current;
    setStatus("loading");
    try {
      const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks("/mediapipe");
      const create = (delegate: "GPU" | "CPU") =>
        HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: "/models/hand_landmarker.task", delegate },
          runningMode: "VIDEO",
          numHands: 1,
          minHandDetectionConfidence: 0.6,
          minTrackingConfidence: 0.5,
        });
      // Some browsers expose WebGL but cannot run the GPU delegate. Fall back
      // to CPU instead of failing the whole gesture feature.
      let landmarker: HandLandmarker;
      try {
        landmarker = await create("GPU");
      } catch {
        landmarker = await create("CPU");
      }
      landmarkerRef.current = landmarker;
      setStatus("ready");
      return landmarker;
    } catch (err) {
      setStatus("error");
      setError(t("gestureModelError"));
      return null;
    }
  };

  const startCamera = async () => {
    setError(null);
    const landmarker = await ensureLandmarker();
    if (!landmarker) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      setLive(true);
      loop();
    } catch {
      setError(t("gestureCameraError"));
    }
  };

  const loop = () => {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !landmarker || video.readyState < 2) {
      rafRef.current = window.requestAnimationFrame(loop);
      return;
    }
    try {
      const result = landmarker.detectForVideo(video, performance.now());
      const hand = result.landmarks?.[0];
      const features = hand ? normalizeHand(hand) : null;
      const profile = profileRef.current;
      const trainer = recordingRef.current;

      if (!features) historyRef.current = [];

      if (trainer && features && Date.now() - lastSampleAtRef.current >= SAMPLE_SPACING_MS) {
        lastSampleAtRef.current = Date.now();
        trainer.samples.push(features);
        setProgress(trainer.samples.length);
        if (trainer.samples.length >= SAMPLES_PER_GESTURE) {
          finishRecording(trainer);
        }
      } else if (!trainer && !candidateRef.current && features && profile?.gestures.length && Date.now() > cooldownRef.current) {
        const match = classifyGesture(features, samplesRef.current, profile.threshold);
        historyRef.current = [...historyRef.current.slice(-4), match?.gestureId ?? null];
        const stable = stableGesture(historyRef.current, 3);
        if (stable && match) {
          setCandidate(match);
          setLastSeen(match.name);
        }
      }
    } catch {
      // A single bad frame is not fatal; keep looking.
    }
    rafRef.current = window.requestAnimationFrame(loop);
  };

  // The loop reads samples through a ref so it always sees the newest training set.
  const samplesRef = useRef<GestureSample[]>([]);
  samplesRef.current = samples;

  const startRecording = async (gesture: GestureDefinition) => {
    if (!live) await startCamera();
    if (!landmarkerRef.current) return;
    recordingRef.current = { ...gesture, samples: [] };
    historyRef.current = [];
    lastSampleAtRef.current = 0;
    setRecording(gesture.id);
    setProgress(0);
  };

  const finishRecording = async (trainer: GestureDefinition) => {
    recordingRef.current = null;
    lastSampleAtRef.current = 0;
    setRecording(null);
    setProgress(0);
    if (trainer.samples.length < SAMPLES_PER_GESTURE) return;
    const existing = profileRef.current?.gestures ?? [];
    const next = [...existing.filter(gesture => gesture.id !== trainer.id), trainer];
    const allSamples: GestureSample[] = next.flatMap(gesture =>
      gesture.samples.map(features => ({ gestureId: gesture.id, name: gesture.name, phrase: gesture.phrase, features }))
    );
    const profile: GestureProfile = {
      gestures: next,
      threshold: thresholdFromSamples(allSamples),
      updatedAt: Date.now(),
    };
    await saveGestures(profile);
    setLastSeen(null);
  };

  const addGesture = async () => {
    if (!name.trim() || (!phrase.trim() && !conceptId)) return;
    const linked = allConcepts.find(item => item.id === conceptId);
    const gesture: GestureDefinition = {
      id: `gesture-${Date.now().toString(36)}`,
      name: name.trim(),
      conceptId: linked?.id,
      phrase: phrase.trim() || linked?.labels.en || "",
      samples: [],
    };
    const profile = profileRef.current;
    const next: GestureProfile = {
      gestures: [...(profile?.gestures ?? []), gesture],
      threshold: profile?.threshold ?? 0.3,
      updatedAt: Date.now(),
    };
    await saveGestures(next);
    setName("");
    setPhrase("");
    setConceptId("");
    await startRecording(gesture);
  };

  const removeGesture = async (id: string) => {
    const profile = profileRef.current;
    if (!profile) return;
    const next = profile.gestures.filter(gesture => gesture.id !== id);
    const allSamples: GestureSample[] = next.flatMap(gesture =>
      gesture.samples.map(features => ({ gestureId: gesture.id, name: gesture.name, phrase: gesture.phrase, features }))
    );
    await saveGestures({ gestures: next, threshold: thresholdFromSamples(allSamples), updatedAt: Date.now() });
  };

  const confirm = () => {
    if (!candidate) return;
    const linked = meaningFor(candidate.gestureId);
    const spoken = linked ? linked.labels[outLang] : candidate.phrase;
    announce(spoken);
    logInteraction("gesture-confirm", `${candidate.name} → ${spoken}`);
    cooldownRef.current = Date.now() + 2500;
    historyRef.current = [];
    setCandidate(null);
  };

  const reject = () => {
    cooldownRef.current = Date.now() + 1200;
    historyRef.current = [];
    setCandidate(null);
  };

  const trained = (gestureProfile?.gestures ?? []).filter(gesture => gesture.samples.length > 0);

  const meaningFor = (gestureId: string) => {
    const gesture = gestureProfile?.gestures.find(item => item.id === gestureId);
    if (!gesture) return null;
    return allConcepts.find(item => item.id === gesture.conceptId) ?? null;
  };

  return (
    <section className="panel mb-3 p-4" aria-label={t("gestures")}>
      <h2 className="text-lg font-bold">{t("gestures")}</h2>
      <p className="mb-2 text-sm text-muted-foreground">{t("gesturesHelp")}</p>

      {error ? (
        <p className="mb-2 rounded-lg border border-border bg-card p-2 text-sm" role="alert">
          {error}
        </p>
      ) : null}

      <div className="relative mb-2 overflow-hidden rounded-xl bg-muted">
        <video ref={videoRef} playsInline muted className={`aspect-video w-full object-cover ${live ? "" : "opacity-0"}`} aria-label={t("gestureCamera")} />
        {!live ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
            <Camera className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <button type="button" data-scan className="btn btn-primary" onClick={() => void startCamera()}>
              {status === "loading" ? t("loading") : t("startCamera")}
            </button>
          </div>
        ) : null}
      </div>

      {live ? (
        <div className="grid gap-2">
          {candidate ? (
            <div className="rounded-xl border-2 border-[var(--module-speak)] bg-card p-3" role="status" aria-live="polite">
              <p className="text-sm text-muted-foreground">{t("gestureRecognised")}</p>
              <p className="text-xl font-extrabold">{candidate.name}</p>
              <p className="mt-1 text-sm">
                {t("willSay")}:{" "}
                <span className="font-semibold" lang={settings.outputLang}>
                  {meaningFor(candidate.gestureId)?.labels[outLang] ?? candidate.phrase}
                </span>
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <button type="button" data-scan className="btn btn-primary" onClick={confirm}>
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                  {t("sayIt")}
                </button>
                <button type="button" data-scan className="btn" onClick={reject}>
                  <X className="h-5 w-5" aria-hidden="true" />
                  {t("gestureNo")}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground" role="status">
              {recording ? `${t("recordingGesture")} ${progress} / ${SAMPLES_PER_GESTURE}` : trained.length ? t("gestureWaiting") : t("gestureNeedTraining")}
              {lastSeen && !recording ? ` · ${t("gestureLast")}: ${lastSeen}` : ""}
            </p>
          )}
          <button type="button" data-scan className="btn" onClick={stopCamera}>
            <Square className="h-5 w-5" aria-hidden="true" />
            {t("stopCamera")}
          </button>
        </div>
      ) : null}

      <div className="mt-3 grid gap-2">
        {(gestureProfile?.gestures ?? []).map(gesture => (
          <div key={gesture.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{gesture.name}</p>
              <p className="truncate text-sm text-muted-foreground">
                {allConcepts.find(item => item.id === gesture.conceptId)?.labels[lang] ?? gesture.phrase} · {gesture.samples.length} {t("samples")}
              </p>
            </div>
            <button type="button" data-scan className="btn" onClick={() => void startRecording(gesture)}>
              {recording === gesture.id ? <Check className="h-5 w-5" aria-hidden="true" /> : <Camera className="h-5 w-5" aria-hidden="true" />}
              {t("recordSamples")}
            </button>
            <button type="button" data-scan className="btn btn-ghost" onClick={() => void removeGesture(gesture.id)} aria-label={`${t("deleteWord")}: ${gesture.name}`}>
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <details className="mt-3" open={!(gestureProfile?.gestures.length)}>
        <summary className="cursor-pointer text-sm font-bold">{t("addGesture")}</summary>
        <div className="mt-2 grid gap-2">
          <label className="text-sm font-semibold">
            {t("gestureBoardMeaning")}
            <select
              value={conceptId}
              onChange={event => {
                const id = event.target.value;
                setConceptId(id);
                const linked = allConcepts.find(item => item.id === id);
                if (linked) {
                  setName(linked.labels[lang]);
                  setPhrase(linked.labels.en);
                }
              }}
              className="mt-1 w-full rounded-xl border border-input bg-card px-3 py-2"
            >
              <option value="">{t("gestureOwnPhrase")}</option>
              {allConcepts.map(item => (
                <option key={item.id} value={item.id}>
                  {item.labels[lang]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold">
            {t("gestureName")}
            <input
              type="text"
              value={name}
              onChange={event => setName(event.target.value)}
              className="mt-1 w-full rounded-xl border border-input bg-card px-3 py-2"
            />
          </label>
          <label className="text-sm font-semibold">
            {t("gesturePhrase")}
            <input
              type="text"
              value={phrase}
              onChange={event => setPhrase(event.target.value)}
              className="mt-1 w-full rounded-xl border border-input bg-card px-3 py-2"
              lang={settings.outputLang}
            />
          </label>
          <button
            type="button"
            data-scan
            className="btn btn-primary"
            onClick={() => void addGesture()}
            disabled={!name.trim() || !phrase.trim()}
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            {t("recordSamples")}
          </button>
          <p className="text-xs text-muted-foreground">{t("gestureCalibrationHelp")}</p>
        </div>
      </details>

      <p className="mt-3 text-xs text-muted-foreground">
        {lang === "en" ? "Experimental: accuracy depends on lighting and camera; confirm every message." : t("gestureExperimental")}
      </p>
    </section>
  );
}
