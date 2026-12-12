import { ArrowLeft, BarChart3, GitBranch, RotateCcw, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { AppShell } from "../components/AppShell";
import { ConceptIcon } from "../components/ConceptIcon";
import { buildCommunicationGraph, summariseEvents, type GraphNode } from "../lib/graph";
import { classifyGesture, thresholdFromSamples, type GestureSample } from "../lib/gesture";
import { CONTEXTS, LANG_NAMES, type InteractionEvent } from "../lib/types";
import { useApp } from "../state/AppState";

const KIND_COLORS: Record<GraphNode["kind"], string> = {
  context: "var(--module-respond)",
  concept: "var(--module-speak)",
  gesture: "var(--module-learn)",
  pack: "var(--module-show)",
  preference: "var(--muted-foreground)",
};

interface TestResult {
  total: number;
  correct: number;
  rejected: number;
  unknownTotal: number;
  unknownRejected: number;
}

/**
 * Leave-one-out test on the person's own recordings. Every sample is classified
 * with the other samples only, so the test never sees its own training example.
 * Unknown-gesture rejection hides one whole gesture from the profile and then
 * presents its real samples, rather than inventing noise vectors.
 */
function evaluateProfile(gestures: { id: string; name: string; phrase: string; samples: number[][] }[]): TestResult | null {
  const samples: GestureSample[] = gestures.flatMap(gesture =>
    gesture.samples.map(features => ({ gestureId: gesture.id, name: gesture.name, phrase: gesture.phrase, features }))
  );
  if (samples.length < 3 || gestures.filter(gesture => gesture.samples.length).length < 2) return null;
  let correct = 0;
  for (let i = 0; i < samples.length; i++) {
    const held = samples[i];
    const training = samples.filter((_, index) => index !== i);
    const threshold = thresholdFromSamples(training);
    const match = classifyGesture(held.features, training, threshold);
    if (match?.gestureId === held.gestureId) correct += 1;
  }
  let unknownRejected = 0;
  let unknownTotal = 0;
  for (const heldGesture of gestures.filter(gesture => gesture.samples.length)) {
    const training = samples.filter(sample => sample.gestureId !== heldGesture.id);
    if (!training.some(sample => sample.gestureId !== heldGesture.id)) continue;
    const threshold = thresholdFromSamples(training);
    for (const features of heldGesture.samples) {
      unknownTotal += 1;
      if (!classifyGesture(features, training, threshold)) unknownRejected += 1;
    }
  }
  return { total: samples.length, correct, rejected: samples.length - correct, unknownTotal, unknownRejected };
}

const EVENT_KEYS: Record<InteractionEvent["kind"], string> = {
  select: "eventSelect",
  recommendation: "eventRecommendation",
  "recommendation-accepted": "eventAccepted",
  say: "eventSay",
  "gesture-match": "eventGestureMatch",
  "gesture-confirm": "eventGestureConfirm",
  repair: "eventRepair",
  understand: "eventUnderstand",
};

export default function Studio() {
  const { t, lang, outLang, allConcepts, associations, usage, progress, gestureProfile, packs, events, logInteraction, clearInteractionLog, removeAssociation } =
    useApp();
  const gestures = gestureProfile?.gestures ?? [];
  const [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [showKinds, setShowKinds] = useState<Record<GraphNode["kind"], boolean>>({
    context: true,
    concept: true,
    gesture: true,
    pack: true,
    preference: true,
  });
  const [test, setTest] = useState<TestResult | null>(null);
  const [tested, setTested] = useState(false);
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const graph = useMemo(
    () =>
      buildCommunicationGraph({
        concepts: allConcepts,
        associations,
        usage,
        gestures: gestureProfile,
        packs,
        outputLang: outLang,
        lang,
      }),
    [allConcepts, associations, usage, gestureProfile, packs, outLang, lang]
  );

  const visibleNodes = graph.nodes.filter(node => showKinds[node.kind]);
  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const contexts = visibleNodes.filter(node => node.kind === "context");
    const others = visibleNodes.filter(node => node.kind !== "context");
    contexts.forEach((node, index) => {
      const angle = (index / Math.max(1, contexts.length)) * Math.PI * 2 - Math.PI / 2;
      map.set(node.id, { x: 320 + Math.cos(angle) * 78, y: 215 + Math.sin(angle) * 78 });
    });
    others.forEach((node, index) => {
      const angle = (index / Math.max(1, others.length)) * Math.PI * 2 - Math.PI / 2;
      map.set(node.id, { x: 320 + Math.cos(angle) * 178, y: 215 + Math.sin(angle) * 168 });
    });
    return map;
  }, [visibleNodes]);

  const visibleIds = new Set(visibleNodes.map(node => node.id));
  const edges = graph.edges.filter(edge => visibleIds.has(edge.from) && visibleIds.has(edge.to));
  const selectedNode = graph.nodes.find(node => node.id === selected) ?? null;
  const summary = summariseEvents(events);
  const recent = events.slice(0, 40);

  const runTest = () => {
    setTest(gestureProfile ? evaluateProfile(gestureProfile.gestures) : null);
    setTested(true);
    logInteraction("gesture-match", t("recognitionTest"));
  };

  const kindLabel: Record<GraphNode["kind"], string> = {
    context: t("kindContext"),
    concept: t("kindConcept"),
    gesture: t("kindGesture"),
    pack: t("kindPack"),
    preference: t("kindPreference"),
  };
  const contextLabel = (id: string) => {
    const context = CONTEXTS.find(item => item.id === id);
    return context ? t(context.key) : id;
  };

  return (
    <AppShell title={t("studio")}>
      <h1 className="sr-only">{t("studio")}</h1>
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-muted">
          <GitBranch className="h-6 w-6 text-primary" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">{t("studio")}</h2>
          <p className="text-sm text-muted-foreground">{t("studioDesc")}</p>
        </div>
      </div>

      <section className="panel mb-4 p-4" aria-label={t("graphTitle")}>
        <h2 className="text-lg font-bold">{t("graphTitle")}</h2>
        <p className="mb-2 text-sm text-muted-foreground">{t("graphHelp")}</p>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
          {(Object.keys(showKinds) as GraphNode["kind"][]).map(kind => (
            <label key={kind} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={showKinds[kind]}
                onChange={event => setShowKinds(prev => ({ ...prev, [kind]: event.target.checked }))}
              />
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: KIND_COLORS[kind] }} aria-hidden="true" />
              {kindLabel[kind]}
            </label>
          ))}
          <span className="ml-auto flex gap-1">
            <button type="button" className="btn px-2 py-1" onClick={() => setZoom(value => Math.min(2.2, value + 0.2))} aria-label={t("zoomIn")}>
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" className="btn px-2 py-1" onClick={() => setZoom(value => Math.max(0.6, value - 0.2))} aria-label={t("zoomOut")}>
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn px-2 py-1"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label={t("resetView")}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <svg
            viewBox="0 0 640 430"
            className="h-auto w-full touch-none"
            role="group"
            aria-label={`${t("graphTitle")}: ${graph.stats.concepts} concepts, ${graph.stats.gestures} gestures, ${graph.stats.packs} packs`}
            onPointerDown={event => {
              drag.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
              (event.target as Element).setPointerCapture?.(event.pointerId);
            }}
            onPointerMove={event => {
              if (!drag.current) return;
              setPan({ x: drag.current.panX + event.clientX - drag.current.x, y: drag.current.panY + event.clientY - drag.current.y });
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
          >
            <g transform={`translate(${320 + pan.x} ${215 + pan.y}) scale(${zoom}) translate(-320 -215)`}>
              {edges.map(edge => {
                const from = positions.get(edge.from);
                const to = positions.get(edge.to);
                if (!from || !to) return null;
                return (
                  <line
                    key={edge.id}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={selected === edge.from || selected === edge.to ? "var(--primary)" : "var(--border)"}
                    strokeWidth={Math.min(4, 1 + edge.weight / 3)}
                    opacity={0.8}
                  />
                );
              })}
              {visibleNodes.map(node => {
                const point = positions.get(node.id);
                if (!point) return null;
                const isSelected = selected === node.id;
                const radius = node.kind === "context" ? 17 : 9 + node.weight * 2;
                const label = node.kind === "context" ? contextLabel(node.label) : node.label;
                return (
                  <g
                    key={node.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${label}, ${kindLabel[node.kind]}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelected(node.id)}
                    onKeyDown={event => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelected(node.id);
                      }
                    }}
                    className="graph-node cursor-pointer"
                  >
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={radius}
                      fill={KIND_COLORS[node.kind]}
                      opacity={isSelected ? 1 : 0.82}
                      stroke={isSelected ? "var(--foreground)" : "white"}
                      strokeWidth={isSelected ? 3 : 1.5}
                    />
                    <text
                      x={point.x}
                      y={point.y + radius + 13}
                      textAnchor="middle"
                      className="fill-foreground"
                      style={{ fontSize: node.kind === "context" ? 12 : 10, fontWeight: node.kind === "context" ? 700 : 500 }}
                    >
                      {label.length > 16 ? `${label.slice(0, 15)}…` : label}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <p><strong>{graph.stats.concepts}</strong> {t("graphStatConcepts")}</p>
          <p><strong>{graph.stats.gestures}</strong> {t("graphStatGestures")}</p>
          <p><strong>{graph.stats.packs}</strong> {t("graphStatPacks")}</p>
          <p><strong>{graph.stats.confirmedAssociations}</strong> {t("graphStatChoices")}</p>
        </div>

        {selectedNode ? (
          <div className="mt-3 rounded-xl border border-border p-3" role="status">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{kindLabel[selectedNode.kind]}</p>
            <p className="text-lg font-bold">{selectedNode.kind === "context" ? contextLabel(selectedNode.label) : selectedNode.label}</p>
            <p className="text-sm text-muted-foreground">{selectedNode.detail}</p>
            {selectedNode.kind === "concept" ? (
              <p className="mt-1 text-sm">
                {associations.filter(item => `concept:${item.conceptId}` === selectedNode.id).map(item => `${contextLabel(item.context)}: ${item.count}`).join(" · ") || t("noContextLinks")}
              </p>
            ) : null}
            <button type="button" className="btn mt-2 px-3 py-1 text-sm" onClick={() => setSelected(null)}>
              {t("close")}
            </button>
          </div>
        ) : null}

        {associations.length ? (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-bold">{t("learnedConcepts")} ({associations.length})</summary>
            <ul className="mt-2 grid gap-1">
              {associations
                .slice()
                .sort((a, b) => b.count - a.count)
                .map(item => (
                  <li key={item.id} className="flex items-center gap-2 rounded-lg border border-border p-2 text-sm">
                    <span className="min-w-0 flex-1">
                    <strong>{allConcepts.find(concept => concept.id === item.conceptId)?.labels[lang] ?? item.conceptId}</strong> · {contextLabel(item.context)} · {item.count} {item.count === 1 ? t("choice") : t("choicesCount")} · {item.accepted} {t("acceptedCount")}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost px-2 py-1"
                      onClick={() => void removeAssociation(item.id)}
                      aria-label={`Remove link ${item.id}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section className="panel mb-4 p-4" aria-label={t("recognitionTest")}>
        <h2 className="text-lg font-bold">{t("recognitionTest")}</h2>
        <p className="mb-2 text-sm text-muted-foreground">{t("recognitionHelp")}</p>
        <button type="button" className="btn btn-primary" onClick={runTest}>
          <BarChart3 className="h-5 w-5" aria-hidden="true" />
          {t("runTest")}
        </button>
        {tested && !test ? <p className="mt-2 text-sm text-muted-foreground">{gestures.filter(gesture => gesture.samples.length).length < 2 ? t("needTwoGestures") : t("noSamplesYet")}</p> : null}
        {test ? (
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-border p-3">
              <dt className="text-muted-foreground">{t("accuracy")}</dt>
              <dd className="text-2xl font-extrabold">
                {Math.round((test.correct / test.total) * 100)}%
              </dd>
              <dd className="text-xs text-muted-foreground">
                {test.correct} / {test.total}
              </dd>
            </div>
            <div className="rounded-xl border border-border p-3">
              <dt className="text-muted-foreground">{t("rejectUnknown")}</dt>
              <dd className="text-2xl font-extrabold">
                {test.unknownTotal ? `${Math.round((test.unknownRejected / test.unknownTotal) * 100)}%` : "—"}
              </dd>
              <dd className="text-xs text-muted-foreground">
                {test.unknownRejected} / {test.unknownTotal}
              </dd>
            </div>
          </dl>
        ) : null}
        {gestures.length ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {gestures.length} gestures · {gestures.reduce((sum, gesture) => sum + gesture.samples.length, 0)} samples
          </p>
        ) : null}
      </section>

      <section className="panel mb-4 p-4" aria-label={t("replay")}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">{t("replay")}</h2>
            <p className="text-sm text-muted-foreground">{t("replayHelp")}</p>
          </div>
          <button type="button" className="btn px-3 py-1 text-sm" onClick={() => void clearInteractionLog()}>
            {t("clearLog")}
          </button>
        </div>
        <p className="mt-2 text-sm">
          <strong>{summary.count}</strong> actions
          {summary.averageMs !== null ? ` · average ${summary.averageMs} ms · slowest ${summary.maxMs} ms` : ""}
        </p>
        {recent.length ? (
          <ol className="mt-2 grid gap-1">
            {recent.map(event => (
              <li key={event.id} className="flex items-start gap-2 rounded-lg border border-border p-2 text-sm">
                <span className="w-20 shrink-0 text-xs text-muted-foreground">
                  {new Date(event.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </span>
                <span className="min-w-0 flex-1">
                  <strong>{t(EVENT_KEYS[event.kind])}</strong>
                  {event.context ? ` · ${event.context}` : ""}
                  <span className="block break-words text-muted-foreground">{event.detail}</span>
                </span>
                {typeof event.durationMs === "number" ? (
                  <span className="shrink-0 text-xs text-muted-foreground">{Math.round(event.durationMs)} ms</span>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t("noActions")}</p>
        )}
      </section>

      <section className="panel p-4" aria-label={t("studioLimits")}>
        <h2 className="text-lg font-bold">{t("studioLimits")}</h2>
        <p className="text-sm text-muted-foreground">{t("studioLimitsText")}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          {t("conceptIcons")}: <ConceptIcon icon="water" className="inline h-4 w-4" /> · {t("outputLanguageLabel")}: {LANG_NAMES[outLang]}
        </p>
        <a href="/settings" className="btn mt-3 w-fit px-3 py-1 text-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("settings")}
        </a>
      </section>
    </AppShell>
  );
}
