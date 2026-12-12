import { Download, ImagePlus, Trash2, Volume2 } from "lucide-react";
import { useRef, useState } from "react";
import { AppShell } from "../components/AppShell";
import { ConceptIcon } from "../components/ConceptIcon";
import { fileToDataUrl } from "../lib/image";
import { trpc } from "../lib/trpc";
import { exportData } from "../lib/storage";
import { LANG_NAMES, LANGS, type Concept, type Lang } from "../lib/types";
import { useApp } from "../state/AppState";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="panel mb-3 p-4">
      <h2 className="text-lg font-bold">{title}</h2>
      {description ? <p className="mb-2 text-sm text-muted-foreground">{description}</p> : null}
      <div className={description ? "" : "mt-2"}>{children}</div>
    </section>
  );
}

function ChoiceRow<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="mb-3">
      <p className="mb-1 text-sm font-semibold">{label}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map(option => (
          <button
            key={String(option.value)}
            type="button"
            data-scan
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={`btn ${value === option.value ? "btn-primary" : ""}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <button
      type="button"
      data-scan
      aria-pressed={checked}
      onClick={() => onChange(!checked)}
      className="mb-2 flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-left"
    >
      <span className="text-base font-semibold">{label}</span>
      <span
        className={`flex h-7 w-12 items-center rounded-full p-0.5 transition-colors ${checked ? "bg-primary" : "bg-muted"}`}
        aria-hidden="true"
      >
        <span className={`h-6 w-6 rounded-full bg-white shadow ${checked ? "translate-x-5" : ""}`} />
      </span>
      <span className="sr-only">{checked ? "On" : "Off"}</span>
    </button>
  );
}

export default function Settings() {
  const { settings, updateSettings, t, lang, allConcepts, customConcepts, removeConcept, addConcept, speakText, lessons, removeLesson, clearEverything, announce } =
    useApp();
  const [confirmClear, setConfirmClear] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhoto, setNewPhoto] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const translate = trpc.ai.translateConcept.useMutation();

  const langOptions = LANGS.map(value => ({ value: value as Lang, label: LANG_NAMES[value] }));

  const downloadExport = async () => {
    const bundle = await exportData(settings);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `express-data-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const addPhotoWord = async () => {
    if (!newName.trim() || !newPhoto) return;
    setAdding(true);
    setAddError(null);
    translate.mutate(
      { labelEn: newName.trim(), lang },
      {
        onSuccess: async data => {
          const concept: Concept = {
            id: `custom-${newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-4)}`,
            role: "noun",
            category: "things",
            icon: data?.icon ?? "idea",
            labels: { en: newName.trim(), ml: data?.label_ml ?? newName.trim(), hi: data?.label_hi ?? newName.trim() },
            photo: newPhoto,
            source: "custom",
            approved: true,
            createdAt: Date.now(),
          };
          await addConcept(concept);
          setNewName("");
          setNewPhoto(null);
          setAdding(false);
          announce(t("savedWord"));
        },
        onError: () => {
          setAddError(t("aiUnavailable"));
          setAdding(false);
        },
      }
    );
  };

  return (
    <AppShell title={t("caregiver")} wide>
      <Section title={t("language")} description={t("languageHelp")}>
        <ChoiceRow label={t("screenLanguage")} value={settings.interfaceLang} options={langOptions} onChange={value => updateSettings({ interfaceLang: value })} />
        <ChoiceRow label={t("speechLanguage")} value={settings.outputLang} options={langOptions} onChange={value => updateSettings({ outputLang: value })} />
        <ChoiceRow
          label={t("partnerLanguage")}
          value={settings.partnerLang}
          options={[{ value: "auto" as const, label: t("autoDetect") }, ...langOptions]}
          onChange={value => updateSettings({ partnerLang: value })}
        />
      </Section>

      <Section title={t("textSize")}>
        <ChoiceRow
          label={t("textSize")}
          value={settings.textScale}
          options={[
            { value: "normal", label: "A" },
            { value: "large", label: "A+" },
            { value: "xlarge", label: "A++" },
          ]}
          onChange={value => updateSettings({ textScale: value })}
        />
        <ChoiceRow
          label={t("buttonSize")}
          value={settings.tilesPerRow}
          options={[
            { value: 2, label: "2" },
            { value: 3, label: "3" },
            { value: 4, label: "4" },
          ]}
          onChange={value => updateSettings({ tilesPerRow: value as 2 | 3 | 4 })}
        />
        <ChoiceRow
          label={t("tileSize")}
          value={settings.tileSize}
          options={[
            { value: "standard", label: "S" },
            { value: "large", label: "M" },
            { value: "xlarge", label: "L" },
          ]}
          onChange={value => updateSettings({ tileSize: value })}
        />
      </Section>

      <Section title={t("speechSpeed")}>
        <label htmlFor="speech-rate" className="text-sm font-semibold">
          {t("speechSpeed")}: {settings.speechRate.toFixed(1)}×
        </label>
        <input
          id="speech-rate"
          type="range"
          min={0.6}
          max={1.4}
          step={0.1}
          value={settings.speechRate}
          onChange={event => updateSettings({ speechRate: Number(event.target.value) })}
          className="mt-2 w-full accent-[var(--primary)]"
        />
        <button type="button" data-scan className="btn mt-2" onClick={() => speakText(t("speechSpeed"))}>
          <Volume2 className="h-5 w-5" aria-hidden="true" />
          {t("listenAgain")}
        </button>
      </Section>

      <Section title={t("alwaysAvailable")}>
        <Toggle label={t("audioGuidance")} checked={settings.audioGuidance} onChange={value => updateSettings({ audioGuidance: value })} />
        <Toggle label={t("showLabels")} checked={settings.showLabels} onChange={value => updateSettings({ showLabels: value })} />
        <Toggle label={t("highContrast")} checked={settings.highContrast} onChange={value => updateSettings({ highContrast: value })} />
        <Toggle label={t("reduceMotion")} checked={settings.reduceMotion} onChange={value => updateSettings({ reduceMotion: value })} />
        <Toggle label={t("naturalVoice")} checked={settings.serverVoice} onChange={value => updateSettings({ serverVoice: value })} />
      </Section>

      <Section title={t("scanning")} description={t("scanHelp")}>
        <Toggle label={t("scanning")} checked={settings.scanEnabled} onChange={value => updateSettings({ scanEnabled: value })} />
        <label htmlFor="scan-speed" className="text-sm font-semibold">
          {t("scanSpeed")}: {(settings.scanSpeedMs / 1000).toFixed(1)}s
        </label>
        <input
          id="scan-speed"
          type="range"
          min={600}
          max={4000}
          step={200}
          value={settings.scanSpeedMs}
          onChange={event => updateSettings({ scanSpeedMs: Number(event.target.value) })}
          className="mt-2 w-full accent-[var(--primary)]"
        />
      </Section>

      <Section title={t("myWords")} description={t("customWordHelp")}>
        {customConcepts.length ? (
          <div className="mb-3 grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))" }}>
            {customConcepts.map(concept => (
              <div key={concept.id} className="tile">
                <ConceptIcon concept={concept} className="tile-icon" />
                <span className="tile-label">{concept.labels[lang]}</span>
                <button
                  type="button"
                  data-scan
                  className="btn btn-ghost min-h-0 px-2 py-1 text-xs"
                  onClick={() => void removeConcept(concept.id)}
                  aria-label={`${t("deleteWord")}: ${concept.labels[lang]}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {t("deleteWord")}
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <div className="rounded-xl border border-dashed border-border p-3">
          <p className="mb-2 text-sm font-semibold">{t("addPhotoWord")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" data-scan className="btn" onClick={() => fileRef.current?.click()}>
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
              {t("choosePhoto")}
            </button>
            {newPhoto ? <img src={newPhoto} alt="" className="h-14 w-14 rounded-lg object-cover" /> : null}
          </div>
          <label htmlFor="new-word-name" className="mt-2 block text-sm font-semibold">
            {t("nameIt")}
          </label>
          <input
            id="new-word-name"
            value={newName}
            onChange={event => setNewName(event.target.value)}
            className="mt-1 w-full rounded-xl border border-input bg-card p-3"
          />
          <button type="button" data-scan className="btn btn-primary mt-2" onClick={addPhotoWord} disabled={!newName.trim() || !newPhoto || adding}>
            {adding ? t("loading") : t("add")}
          </button>
          {addError ? <p className="mt-1 text-sm text-muted-foreground">{addError}</p> : null}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            onChange={async event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              try {
                setNewPhoto(await fileToDataUrl(file, 640));
              } catch {
                setAddError(t("emptyLesson"));
              }
            }}
          />
        </div>
      </Section>

      {lessons.length ? (
        <Section title={t("savedLessons")}>
          <ul className="grid gap-2">
            {lessons.map(lesson => (
              <li key={lesson.id} className="flex items-center gap-2 rounded-xl border border-border p-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{lesson.title}</span>
                <button
                  type="button"
                  data-scan
                  className="btn btn-ghost"
                  onClick={() => void removeLesson(lesson.id)}
                  aria-label={`${t("deleteWord")}: ${lesson.title}`}
                >
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title={t("exportData")}>
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" data-scan className="btn" onClick={downloadExport}>
            <Download className="h-5 w-5" aria-hidden="true" />
            {t("exportData")}
          </button>
          {confirmClear ? (
            <div className="grid gap-2">
              <p className="text-sm font-medium" role="alert">{t("clearConfirm")}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  data-scan
                  className="btn border-destructive text-destructive"
                  onClick={async () => {
                    await clearEverything();
                    setConfirmClear(false);
                  }}
                >
                  {t("clearData")}
                </button>
                <button type="button" data-scan className="btn" onClick={() => setConfirmClear(false)}>
                  {t("no")}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" data-scan className="btn" onClick={() => setConfirmClear(true)}>
              <Trash2 className="h-5 w-5" aria-hidden="true" />
              {t("clearData")}
            </button>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          EXPRESS keeps your words, photos and lessons on this device only. {allConcepts.length} words available.
        </p>
      </Section>
    </AppShell>
  );
}
