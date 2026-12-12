import { Download, ImagePlus, Sparkles, Trash2, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { AppShell } from "../components/AppShell";
import { AgentStatus } from "../components/AgentStatus";
import { PackPreview, ShortcutPreview } from "../components/AgentPreviews";
import { ConceptIcon } from "../components/ConceptIcon";
import { PassportCard } from "../components/PassportCard";
import { fileToDataUrl } from "../lib/image";
import { ASSISTANCE_OPTIONS, INTERACTION_OPTIONS } from "../lib/passport";
import { trpc } from "../lib/trpc";
import { cacheAgentResult, exportData, readAgentCache } from "../lib/storage";
import { useAgentJob } from "../lib/useAgentJob";
import {
  LANG_NAMES,
  LANGS,
  SITUATIONS,
  type AgentPackResult,
  type AgentShortcutResult,
  type Concept,
  type Lang,
  type SituationId,
} from "../lib/types";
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
  const [, navigate] = useLocation();
  const {
    settings,
    updateSettings,
    t,
    lang,
    outLang,
    allConcepts,
    customConcepts,
    removeConcept,
    addConcept,
    speakText,
    lessons,
    removeLesson,
    clearEverything,
    announce,
    packs,
    addPack,
    removePack,
    shortcuts,
    addShortcut,
    removeShortcut,
    progress,
    usage,
    passport,
    updatePassport,
  } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhoto, setNewPhoto] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const translate = trpc.ai.translateConcept.useMutation();
  const agentStatus = trpc.agent.status.useQuery(undefined, { refetchInterval: 30_000, retry: false });
  const packMutation = trpc.agent.pack.useMutation();
  const shortcutMutation = trpc.agent.shortcuts.useMutation();
  const packJob = useAgentJob();
  const shortcutJob = useAgentJob();
  const [situation, setSituation] = useState<SituationId>("hospital");
  const [situationNote, setSituationNote] = useState("");
  const [packResult, setPackResult] = useState<AgentPackResult | null>(null);
  const [shortcutResult, setShortcutResult] = useState<AgentShortcutResult | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [agentSaved, setAgentSaved] = useState<string | null>(null);
  const [passportOpen, setPassportOpen] = useState(false);

  useEffect(() => {
    if (packJob.job?.status === "done" && packJob.job.result) {
      setPackResult(packJob.job.result as AgentPackResult);
      void cacheAgentResult(`pack:${situation}:${outLang}`, packJob.job.result);
    }
  }, [packJob.job, situation, outLang]);

  useEffect(() => {
    if (shortcutJob.job?.status === "done" && shortcutJob.job.result) {
      setShortcutResult(shortcutJob.job.result as AgentShortcutResult);
    }
  }, [shortcutJob.job]);

  const langOptions = LANGS.map(value => ({ value: value as Lang, label: LANG_NAMES[value] }));

  const toggleList = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter(item => item !== id) : [...list, id];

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


  const makePack = async () => {
    setAgentError(null);
    setAgentSaved(null);
    if (!settings.agentEnabled) {
      setAgentError(t("turnOnAgent"));
      return;
    }
    if (!agentStatus.data?.configured) {
      setAgentError(t("agentNotConfigured"));
      return;
    }
    const personalWords = customConcepts.slice(0, 16).map(c => c.labels.en);
    const cacheKey = `pack:${situation}:${outLang}`;
    const cached = await readAgentCache(cacheKey);
    if (cached) {
      setPackResult(cached as AgentPackResult);
      return;
    }
    packMutation.mutate(
      { situation, situationNote: situationNote.trim() || undefined, lang: outLang, personalWords },
      {
        onSuccess: job => packJob.start(job),
        onError: error => setAgentError(error.message || t("aiUnavailable")),
      }
    );
  };

  const findShortcuts = async () => {
    setAgentError(null);
    setAgentSaved(null);
    if (!settings.agentEnabled) {
      setAgentError(t("turnOnAgent"));
      return;
    }
    if (!agentStatus.data?.configured) {
      setAgentError(t("agentNotConfigured"));
      return;
    }
    const labels = new Map(allConcepts.map(c => [c.id, c.labels.en]));
    const counts = new Map<string, number>();
    for (const event of usage) {
      const label = labels.get(event.conceptId);
      if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    const sequences = new Map<string, { labels: string[]; count: number }>();
    for (let i = 1; i < usage.length; i++) {
      const prev = usage[i - 1];
      const current = usage[i];
      if (current.at - prev.at > 60_000) continue;
      const a = labels.get(prev.conceptId);
      const b = labels.get(current.conceptId);
      if (!a || !b || a === b) continue;
      const key = `${a}→${b}`;
      sequences.set(key, { labels: [a, b], count: (sequences.get(key)?.count ?? 0) + 1 });
    }
    const frequent = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([label, count]) => ({ label, count }));
    const seqs = [...sequences.values()].filter(s => s.count > 1).sort((a, b) => b.count - a.count).slice(0, 12);
    if (!frequent.length) {
      setAgentError(t("shortcutsHelp"));
      return;
    }
    shortcutMutation.mutate(
      { lang: outLang, frequent, sequences: seqs },
      {
        onSuccess: job => shortcutJob.start(job),
        onError: error => setAgentError(error.message || t("aiUnavailable")),
      }
    );
  };

  return (
    <AppShell title={t("settings")} wide>
      <h1 className="sr-only">{t("caregiver")}</h1>
      <Section title={t("studio")} description={t("studioDesc")}>
        <button type="button" data-scan className="btn btn-primary" onClick={() => navigate("/studio")}>
          {t("openStudio")}
        </button>
      </Section>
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

      <Section title={t("experimentalGestures")} description={t("experimentalGesturesHelp")}>
        <Toggle
          label={t("experimentalGestures")}
          checked={settings.gestureEnabled}
          onChange={value => updateSettings({ gestureEnabled: value })}
        />
      </Section>

      <Section title={t("agent")} description={t("agentHelp")}>
        <p className="mb-2 text-sm font-semibold" role="status">
          {agentStatus.data?.configured
            ? `${t("agentConnected")} · ${agentStatus.data.remaining} ${t("agentTasksLeft")}`
            : t("agentNotConfigured")}
        </p>
        {agentStatus.data?.configured ? (
          <p className="mb-2 text-xs text-muted-foreground">
            {agentStatus.data.api} · {agentStatus.data.profile} · {agentStatus.data.usedToday}/{agentStatus.data.dailyLimit}
          </p>
        ) : null}
        <Toggle label={t("allowAgent")} checked={settings.agentEnabled} onChange={value => updateSettings({ agentEnabled: value })} />
        <Toggle
          label={t("allowLearningShare")}
          checked={settings.agentShareLearning}
          onChange={value => updateSettings({ agentShareLearning: value })}
        />
        <p className="text-xs text-muted-foreground">{t("learningShareHelp")}</p>
        {agentError ? (
          <p className="mt-2 rounded-lg border border-border bg-card p-2 text-sm" role="alert">
            {agentError}
          </p>
        ) : null}
        {agentSaved ? (
          <p className="mt-2 text-sm font-semibold" role="status">
            {agentSaved}
          </p>
        ) : null}
      </Section>

      <Section title={t("situationPacks")} description={t("situationPacksHelp")}>
        <ChoiceRow
          label={t("situationPacks")}
          value={situation}
          options={SITUATIONS.map(s => ({ value: s.id, label: t(`sit${s.id[0].toUpperCase()}${s.id.slice(1)}`) }))}
          onChange={value => {
            setSituation(value);
            setPackResult(null);
          }}
        />
        <p className="mb-2 text-xs text-muted-foreground">
          {t(`sit${situation[0].toUpperCase()}${situation.slice(1)}Hint`)}
        </p>
        <label htmlFor="situation-note" className="text-sm font-semibold">
          {t("somethingElse")}
        </label>
        <input
          id="situation-note"
          value={situationNote}
          onChange={event => setSituationNote(event.target.value)}
          maxLength={160}
          className="mt-1 mb-2 w-full rounded-xl border border-input bg-card p-3"
        />
        <button
          type="button"
          data-scan
          className="btn btn-primary whitespace-normal text-center"
          onClick={() => void makePack()}
          disabled={packJob.busy || packMutation.isPending || !settings.agentEnabled}
        >
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          {t("makePack")}
        </button>
        <div className="mt-2">
          <AgentStatus job={packJob.job} pollError={packJob.pollError} onCancel={() => void packJob.stop()} />
        </div>
        {packResult ? (
          <div className="mt-2">
            <PackPreview
              pack={packResult}
              situation={situation}
              lang={outLang}
              onSave={async pack => {
                await addPack(pack);
                setPackResult(null);
                packJob.reset();
                setAgentSaved(t("savedPacks"));
              }}
              onDiscard={() => {
                setPackResult(null);
                packJob.reset();
              }}
            />
          </div>
        ) : null}
        <h3 className="mt-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">{t("savedPacks")}</h3>
        {packs.length ? (
          <ul className="mt-1 grid gap-2">
            {packs.map(pack => (
              <li key={pack.id} className="flex items-center gap-2 rounded-xl border border-border p-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {pack.title} · {pack.groups.reduce((sum, g) => sum + g.phrases.length, 0)}
                </span>
                <button
                  type="button"
                  data-scan
                  className="btn btn-ghost"
                  aria-label={`${t("deleteWord")}: ${pack.title}`}
                  onClick={() => void removePack(pack.id)}
                >
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">{t("noPacks")}</p>
        )}
      </Section>

      <Section title={t("shortcuts")} description={t("shortcutsHelp")}>
        <button
          type="button"
          data-scan
          className="btn btn-primary whitespace-normal text-center"
          onClick={() => void findShortcuts()}
          disabled={shortcutJob.busy || shortcutMutation.isPending || !settings.agentEnabled}
        >
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          {t("findShortcuts")}
        </button>
        <div className="mt-2">
          <AgentStatus job={shortcutJob.job} pollError={shortcutJob.pollError} onCancel={() => void shortcutJob.stop()} />
        </div>
        {shortcutResult ? (
          <div className="mt-2">
            <ShortcutPreview
              result={shortcutResult}
              onAdd={async shortcut => {
                await addShortcut(shortcut);
                setAgentSaved(t("savedShortcuts"));
              }}
              onDiscard={() => {
                setShortcutResult(null);
                shortcutJob.reset();
              }}
            />
          </div>
        ) : null}
        <h3 className="mt-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">{t("savedShortcuts")}</h3>
        {shortcuts.length ? (
          <ul className="mt-1 grid gap-2">
            {shortcuts.map(shortcut => (
              <li key={shortcut.id} className="flex items-center gap-2 rounded-xl border border-border p-2">
                <ConceptIcon icon={shortcut.icon} className="h-5 w-5 shrink-0" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{shortcut.label[lang]}</span>
                <button
                  type="button"
                  data-scan
                  className="btn btn-ghost"
                  aria-label={`${t("deleteWord")}: ${shortcut.label[lang]}`}
                  onClick={() => void removeShortcut(shortcut.id)}
                >
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </Section>

      <Section title={t("passport")} description={t("passportHelp")}>
        <div className="grid gap-3">
          <label className="text-sm font-semibold">
            {t("passportName")}
            <input
              type="text"
              value={passport.name}
              onChange={event => void updatePassport({ name: event.target.value })}
              className="mt-1 w-full rounded-xl border border-input bg-card px-3 py-3 text-base"
              autoComplete="name"
            />
          </label>

          <ChoiceRow
            label={t("preferredLanguage")}
            value={passport.preferredLang}
            options={langOptions}
            onChange={value => void updatePassport({ preferredLang: value })}
          />

          <div>
            <p className="mb-1 text-sm font-semibold">{t("alsoUnderstand")}</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("alsoUnderstand")}>
              {LANGS.map(code => (
                <button
                  key={code}
                  type="button"
                  data-scan
                  aria-pressed={passport.otherLangs.includes(code)}
                  className={`btn ${passport.otherLangs.includes(code) ? "btn-primary" : ""}`}
                  onClick={() => void updatePassport({ otherLangs: toggleList(passport.otherLangs, code) as Lang[] })}
                >
                  {LANG_NAMES[code]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1 text-sm font-semibold">{t("howToTalk")}</p>
            <div className="grid gap-2">
              {INTERACTION_OPTIONS.map(option => (
                <button
                  key={option.id}
                  type="button"
                  data-scan
                  aria-pressed={passport.interaction.includes(option.id)}
                  className={`flex min-h-[48px] items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-left text-sm font-semibold ${
                    passport.interaction.includes(option.id) ? "border-primary" : ""
                  }`}
                  onClick={() => void updatePassport({ interaction: toggleList(passport.interaction, option.id) })}
                >
                  <span>{option.labels[lang]}</span>
                  <span className="text-primary">{passport.interaction.includes(option.id) ? "✓" : ""}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1 text-sm font-semibold">{t("pleaseHelpMe")}</p>
            <div className="grid gap-2">
              {ASSISTANCE_OPTIONS.map(option => (
                <button
                  key={option.id}
                  type="button"
                  data-scan
                  aria-pressed={passport.assistance.includes(option.id)}
                  className={`flex min-h-[48px] items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-left text-sm font-semibold ${
                    passport.assistance.includes(option.id) ? "border-primary" : ""
                  }`}
                  onClick={() => void updatePassport({ assistance: toggleList(passport.assistance, option.id) })}
                >
                  <span>{option.labels[lang]}</span>
                  <span className="text-primary">{passport.assistance.includes(option.id) ? "✓" : ""}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              {t("contactName")}
              <input
                type="text"
                value={passport.contactName}
                onChange={event => void updatePassport({ contactName: event.target.value })}
                className="mt-1 w-full rounded-xl border border-input bg-card px-3 py-3 text-base"
              />
            </label>
            <label className="text-sm font-semibold">
              {t("contactPhone")}
              <input
                type="tel"
                value={passport.contactPhone}
                onChange={event => void updatePassport({ contactPhone: event.target.value })}
                className="mt-1 w-full rounded-xl border border-input bg-card px-3 py-3 text-base"
                inputMode="tel"
              />
            </label>
          </div>

          <button type="button" data-scan className="btn btn-primary btn-lg" onClick={() => setPassportOpen(true)}>
            <Download className="h-5 w-5" aria-hidden="true" />
            {t("openPassport")}
          </button>
          <p className="text-xs text-muted-foreground">{t("noDiagnosisNote")}</p>
        </div>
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
                  className="btn btn-ghost min-h-11 px-2 py-1 text-xs"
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
            aria-label={t("choosePhoto")}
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

      <PassportCard open={passportOpen} onClose={() => setPassportOpen(false)} />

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
          {t("deviceOnly")} {t("wordsAvailable").replace("{n}", String(allConcepts.length))}
        </p>
      </Section>
    </AppShell>
  );
}
