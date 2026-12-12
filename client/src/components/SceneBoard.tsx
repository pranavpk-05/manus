import { Check, MapPin, Plus, Save, Trash2, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { Concept, Lang, MessageOption, SceneHotspot } from "../lib/types";
import { hotspotStyle } from "../lib/scene";
import { useApp } from "../state/AppState";
import { MessagePreview } from "./MessagePreview";

function hotspotFromConcept(concept: Concept, x: number, y: number): SceneHotspot {
  const options: MessageOption[] = [
    { text_en: concept.labels.en, text_ml: concept.labels.ml, text_hi: concept.labels.hi, icon: concept.icon },
    { text_en: "Help me with this", text_ml: "ഇതിൽ എന്നെ സഹായിക്കൂ", text_hi: "इसमें मेरी मदद कीजिए", icon: "help" },
  ];
  return {
    id: `hotspot-${Date.now().toString(36)}`,
    x,
    y,
    w: 0.14,
    h: 0.14,
    label_en: concept.labels.en,
    label_ml: concept.labels.ml,
    label_hi: concept.labels.hi,
    icon: concept.icon,
    options,
    manual: true,
  };
}

/**
 * A saved place with tappable objects. In edit mode a caregiver can add a
 * hotspot by tapping the photo and choosing a word from the board, move it to a
 * new position, or remove it — AI positions are a starting point, never final.
 */
export function SceneBoard({
  photo,
  initialHotspots,
  initialName,
  editable,
  onSave,
  onExit,
}: {
  photo: string;
  initialHotspots: SceneHotspot[];
  initialName?: string;
  editable?: boolean;
  onSave?: (name: string, hotspots: SceneHotspot[]) => Promise<void> | void;
  onExit: () => void;
}) {
  const { t, lang, outLang, allConcepts, speakText, announce } = useApp();
  const [hotspots, setHotspots] = useState<SceneHotspot[]>(initialHotspots);
  const [name, setName] = useState(initialName ?? "");
  const [selected, setSelected] = useState<SceneHotspot | null>(null);
  const [pending, setPending] = useState<MessageOption | null>(null);
  const [adding, setAdding] = useState<{ x: number; y: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);

  const choices = useMemo(() => {
    const list = allConcepts.filter(c => c.category !== "core").slice(0, 120);
    const q = query.trim().toLowerCase();
    return (q ? list.filter(c => c.labels.en.toLowerCase().includes(q) || c.labels.ml.includes(query) || c.labels.hi.includes(query)) : list).slice(0, 18);
  }, [allConcepts, query]);

  const pointFromEvent = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const x = Math.min(0.95, Math.max(0.02, (event.clientX - rect.left) / rect.width));
    const y = Math.min(0.95, Math.max(0.02, (event.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const onPhotoClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!editable) return;
    const point = pointFromEvent(event);
    if (!point) return;
    if (moving && selected) {
      setHotspots(prev => prev.map(h => (h.id === selected.id ? { ...h, ...point } : h)));
      setSelected({ ...selected, ...point });
      setMoving(false);
      return;
    }
    setAdding(point);
  };

  const addConceptAt = (concept: Concept) => {
    if (!adding) return;
    const hotspot = hotspotFromConcept(concept, adding.x, adding.y);
    setHotspots(prev => [...prev, hotspot]);
    setAdding(null);
    setQuery("");
    setSelected(hotspot);
  };

  const removeSelected = () => {
    if (!selected) return;
    setHotspots(prev => prev.filter(h => h.id !== selected.id));
    setSelected(null);
  };

  const save = async () => {
    if (!onSave) return;
    await onSave(name.trim() || t("sceneName"), hotspots);
    setSaved(true);
  };

  const speakOption = (option: MessageOption) => {
    setPending(option);
  };

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("scenes")}</p>
          <h2 className="text-xl font-extrabold">{initialName || t("sceneName")}</h2>
        </div>
        <button type="button" data-scan className="btn" onClick={onExit} aria-label={t("close")}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div
        ref={frameRef}
        onClick={onPhotoClick}
        className="relative overflow-hidden rounded-2xl border border-border bg-black/5"
        style={{ touchAction: "manipulation" }}
      >
        <img src={photo} alt={initialName || t("scenes")} className="block w-full select-none" draggable={false} />
        {hotspots.map(hotspot => (
          <button
            key={hotspot.id}
            type="button"
            data-scan
            aria-pressed={selected?.id === hotspot.id}
            aria-label={hotspot[`label_${lang}` as "label_en"]}
            onClick={event => {
              event.stopPropagation();
              setSelected(hotspot);
              setPending(null);
              void speakText(hotspot[`label_${outLang}` as "label_en"]);
            }}
            className={`absolute flex min-h-[44px] min-w-[44px] -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-1 rounded-xl border-2 px-2 py-1 text-sm font-bold shadow-sm ${
              selected?.id === hotspot.id ? "border-primary bg-primary text-primary-foreground" : "border-white bg-background/90"
            }`}
            style={hotspotStyle(hotspot)}
          >
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{hotspot[`label_${lang}` as "label_en"]}</span>
          </button>
        ))}
        {editable && !hotspots.length ? (
          <p className="absolute inset-x-0 bottom-2 mx-auto w-fit rounded-lg bg-background/95 px-3 py-1 text-sm font-semibold">{t("tapObject")}</p>
        ) : null}
      </div>

      {editable ? (
        <div className="panel p-3">
          <p className="text-sm text-muted-foreground">{t("sceneHint")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" data-scan className="btn" onClick={() => setAdding({ x: 0.5, y: 0.5 })}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              {t("addHotspot")}
            </button>
            {selected ? (
              <>
                <button type="button" data-scan className="btn" onClick={() => setMoving(true)} aria-pressed={moving}>
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                  {moving ? t("tapObject") : t("correction")}
                </button>
                <button type="button" data-scan className="btn" onClick={removeSelected}>
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                  {t("deleteHotspot")}
                </button>
              </>
            ) : null}
          </div>
          <label htmlFor="scene-name" className="mt-3 block text-sm font-semibold">
            {t("sceneName")}
          </label>
          <input
            id="scene-name"
            value={name}
            onChange={event => setName(event.target.value)}
            className="mt-1 w-full rounded-xl border border-input bg-card p-3 text-base"
            placeholder={t("sceneName")}
          />
          <button type="button" data-scan className="btn btn-primary btn-lg mt-2 w-full" onClick={save} disabled={!hotspots.length}>
            <Save className="h-5 w-5" aria-hidden="true" />
            {saved ? t("sceneSaved") : t("saveScene")}
          </button>
        </div>
      ) : null}

      {selected ? (
        <section className="panel p-4" aria-label={selected[`label_${lang}` as "label_en"]}>
          <h3 className="text-lg font-bold">{selected[`label_${lang}` as "label_en"]}</h3>
          <p className="text-sm text-muted-foreground">{t("chooseObject")}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {selected.options.map((option, index) => (
              <button
                key={index}
                type="button"
                data-scan
                onClick={() => speakOption(option)}
                className={`tile min-h-[64px] ${pending === option ? "tile-selected" : ""}`}
              >
                <span className="tile-label" lang={outLang}>{option[`text_${outLang}` as "text_en"]}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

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
      ) : null}

      {editable && adding ? (
        <section className="panel p-4">
          <h3 className="text-base font-bold">{t("hotspotLabel")}</h3>
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            aria-label={t("hotspotLabel")}
            className="mt-1 w-full rounded-xl border border-input bg-card p-3 text-base"
          />
          <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))" }}>
            {choices.map(concept => (
              <button key={concept.id} type="button" data-scan className="tile min-h-[64px]" onClick={() => addConceptAt(concept)}>
                <span className="tile-label">{concept.labels[lang]}</span>
                {selected?.label_en === concept.labels.en ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
              </button>
            ))}
          </div>
          <button type="button" data-scan className="btn mt-2 w-full" onClick={() => setAdding(null)}>
            {t("close")}
          </button>
        </section>
      ) : null}
    </div>
  );
}
