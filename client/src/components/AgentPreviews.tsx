import { Check, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { ConceptIcon } from "./ConceptIcon";
import type { AgentPackResult, AgentShortcutResult, Lang, PackPhrase, PhraseShortcut, SituationId, SituationPack } from "../lib/types";
import { useApp } from "../state/AppState";

/**
 * The agent's output is a proposal, never a saved board. Everything here is
 * editable and nothing reaches IndexedDB until the person presses Save.
 */
export function PackPreview({
  pack,
  situation,
  lang,
  onSave,
  onDiscard,
}: {
  pack: AgentPackResult;
  situation: SituationId;
  lang: Lang;
  onSave: (pack: SituationPack) => void;
  onDiscard: () => void;
}) {
  const { t, speakText } = useApp();
  const [title, setTitle] = useState(pack.title);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());

  const toggle = (key: string) => {
    setExcluded(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const included = useMemo(
    () =>
      pack.groups
        .map((group, gi) => ({
          name: group.name,
          phrases: group.phrases
            .map((phrase, pi) => ({ phrase, pi }))
            .filter(({ pi }) => !excluded.has(`${gi}:${pi}`))
            .map(({ phrase, pi }): PackPhrase => ({
              id: `phrase-${gi}-${pi}-${Date.now().toString(36)}`,
              labels: { en: phrase.label_en, ml: phrase.label_ml, hi: phrase.label_hi },
              phrase: { en: phrase.phrase_en, ml: phrase.phrase_ml, hi: phrase.phrase_hi },
              icon: phrase.icon,
            })),
        }))
        .filter(group => group.phrases.length > 0),
    [pack, excluded]
  );

  const save = () => {
    const saved: SituationPack = {
      id: `pack-${situation}-${Date.now().toString(36)}`,
      situation,
      title: title.trim() || pack.title,
      summary: pack.summary,
      groups: included,
      likelyQuestions: pack.likely_questions.map(q => ({
        question: { en: q.question_en, ml: q.question_ml, hi: q.question_hi },
        answerHint: q.answer_hint,
      })),
      practice: pack.practice.map(p => ({ prompt: { en: p.prompt_en, ml: p.prompt_ml, hi: p.prompt_hi } })),
      lang,
      createdAt: Date.now(),
    };
    onSave(saved);
  };

  return (
    <section className="panel mb-3 p-4" aria-label={t("situationPacks")}>
      <p className="mb-2 text-sm text-muted-foreground">{t("agentHelp")}</p>
      <label htmlFor="pack-title" className="text-sm font-semibold">
        {pack.title}
      </label>
      <input
        id="pack-title"
        value={title}
        onChange={event => setTitle(event.target.value)}
        className="mt-1 w-full rounded-xl border border-input bg-card p-3 text-lg font-bold"
      />
      <p className="mt-1 text-sm text-muted-foreground">{pack.summary}</p>

      {pack.groups.map((group, gi) => (
        <div key={`${group.name}-${gi}`} className="mt-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{group.name}</h3>
          <div className="mt-1 grid gap-1.5">
            {group.phrases.map((phrase, pi) => {
              const key = `${gi}:${pi}`;
              const removed = excluded.has(key);
              return (
                <div key={key} className={`flex items-center gap-2 rounded-xl border border-border p-2 ${removed ? "opacity-50" : ""}`}>
                  <button
                    type="button"
                    data-scan
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    onClick={() => speakText(phrase.phrase_en, lang)}
                  >
                    <ConceptIcon icon={phrase.icon} className="h-6 w-6 shrink-0" />
                    <span className="min-w-0">
                      <span className="block truncate text-base font-semibold">{phrase.label_en}</span>
                      <span className="block truncate text-xs text-muted-foreground">{phrase.phrase_en}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    data-scan
                    className="btn btn-ghost"
                    aria-pressed={!removed}
                    aria-label={`${removed ? t("add") : t("deleteWord")}: ${phrase.label_en}`}
                    onClick={() => toggle(key)}
                  >
                    {removed ? <Plus className="h-5 w-5" aria-hidden="true" /> : <Trash2 className="h-5 w-5" aria-hidden="true" />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {pack.likely_questions.length ? (
        <div className="mt-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{t("likelyQuestions")}</h3>
          <ul className="mt-1 grid gap-1 text-sm">
            {pack.likely_questions.map((q, i) => (
              <li key={i} className="rounded-lg border border-border p-2">
                <span className="font-semibold">{q.question_en}</span>
                <span className="block text-muted-foreground">{q.answer_hint}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {pack.practice.length ? (
        <div className="mt-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{t("practiceConversation")}</h3>
          <ul className="mt-1 grid gap-1 text-sm">
            {pack.practice.map((p, i) => (
              <li key={i} className="rounded-lg border border-border p-2">
                {p.prompt_en}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button type="button" data-scan className="btn btn-primary" onClick={save} disabled={!included.length}>
          <Check className="h-5 w-5" aria-hidden="true" />
          {t("savePack")}
        </button>
        <button type="button" data-scan className="btn" onClick={onDiscard}>
          {t("discard")}
        </button>
      </div>
    </section>
  );
}

export function ShortcutPreview({
  result,
  onAdd,
  onDiscard,
}: {
  result: AgentShortcutResult;
  onAdd: (shortcut: PhraseShortcut) => void;
  onDiscard: () => void;
}) {
  const { t, speakText } = useApp();
  const [added, setAdded] = useState<Set<number>>(new Set());

  return (
    <section className="panel mb-3 p-4" aria-label={t("shortcuts")}>
      <p className="mb-2 text-sm text-muted-foreground">{result.summary}</p>
      <ul className="grid gap-2">
        {result.shortcuts.map((shortcut, index) => (
          <li key={index} className="rounded-xl border border-border p-2">
            <div className="flex items-center gap-2">
              <ConceptIcon icon={shortcut.icon} className="h-6 w-6 shrink-0" />
              <button type="button" data-scan className="min-w-0 flex-1 text-left" onClick={() => speakText(shortcut.phrase.en)}>
                <span className="block truncate text-base font-semibold">{shortcut.label.en}</span>
                <span className="block truncate text-xs text-muted-foreground">{shortcut.phrase.en}</span>
              </button>
              <button
                type="button"
                data-scan
                className="btn btn-primary"
                disabled={added.has(index)}
                onClick={() => {
                  onAdd({ ...shortcut, id: `shortcut-${Date.now().toString(36)}-${index}`, createdAt: Date.now() });
                  setAdded(prev => new Set(prev).add(index));
                }}
              >
                {added.has(index) ? <Check className="h-5 w-5" aria-hidden="true" /> : <Plus className="h-5 w-5" aria-hidden="true" />}
                {t("approveShortcut")}
              </button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {shortcut.reason}
              {shortcut.replaces.length ? ` · ${shortcut.replaces.join(" + ")}` : ""}
            </p>
          </li>
        ))}
      </ul>
      <button type="button" data-scan className="btn mt-3" onClick={onDiscard}>
        {t("discard")}
      </button>
    </section>
  );
}
