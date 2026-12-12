import { Pencil, Volume2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lang, MessageOption } from "../lib/types";
import { useApp } from "../state/AppState";

/**
 * AI-generated messages are never spoken on selection. They arrive here first,
 * as a plain preview, and only a deliberate "Say it" turns them into speech.
 */
export function MessagePreview({
  option,
  text,
  lang,
  spokenText,
  spokenLang,
  onConfirm,
  onCancel,
  onEdit,
}: {
  option?: MessageOption | null;
  text?: string;
  /** Interface language used for the label and the edit box. */
  lang: Lang;
  /** Exact wording that will be spoken, when it differs from the label. */
  spokenText?: string;
  spokenLang?: Lang;
  onConfirm: (text: string) => void;
  onCancel: () => void;
  onEdit?: (text: string) => void;
}) {
  const { t, settings } = useApp();
  const resolved = option ? option[`text_${lang}` as "text_en"] : (text ?? "");
  const output = spokenText ?? resolved;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(resolved);

  useEffect(() => {
    setDraft(resolved);
    setEditing(false);
  }, [resolved]);

  if (!resolved) return null;

  return (
    <section className="panel border-2 border-[var(--module-respond)] p-4" aria-label={t("previewTitle")}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("previewTitle")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("previewHint")}</p>
        </div>
        <button type="button" data-scan className="btn btn-ghost shrink-0" onClick={onCancel} aria-label={t("discard")}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {editing ? (
        <textarea
          value={draft}
          onChange={event => setDraft(event.target.value)}
          rows={3}
          aria-label={t("edit")}
          className="mt-3 w-full rounded-xl border border-input bg-card p-3 text-lg"
          lang={lang}
        />
      ) : (
        <p className="mt-3 text-2xl font-bold leading-snug" lang={lang}>
          {resolved}
        </p>
      )}

      {!editing && output !== resolved ? (
        <p className="mt-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          {t("willSay")}: <span className="font-semibold text-foreground" lang={spokenLang ?? lang}>{output}</span>
        </p>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          data-scan
          className="btn btn-primary btn-lg"
          onClick={() => onConfirm(editing ? draft.trim() : output)}
          disabled={editing && !draft.trim()}
        >
          <Volume2 className="h-5 w-5" aria-hidden="true" />
          {t("sayIt")}
        </button>
        {onEdit ? (
          <button type="button" data-scan className="btn btn-lg" onClick={() => setEditing(value => !value)} aria-pressed={editing}>
            <Pencil className="h-5 w-5" aria-hidden="true" />
            {editing ? t("done") : t("edit")}
          </button>
        ) : null}
        <button type="button" data-scan className="btn btn-lg sm:col-span-2" onClick={onCancel}>
          <X className="h-5 w-5" aria-hidden="true" />
          {t("discard")}
        </button>
      </div>
      {!settings.audioGuidance ? null : <p className="mt-2 text-xs text-muted-foreground">{t("tapToSpeak")}</p>}
    </section>
  );
}
