import { ArrowLeft, Sparkles, Trash2, Volume2, Wand2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "../components/AppShell";
import { ConceptIcon } from "../components/ConceptIcon";
import { MessagePreview } from "../components/MessagePreview";
import { ConceptTile, OptionTile } from "../components/Tiles";
import { CATEGORY_ORDER } from "../lib/concepts";
import { buildSentence, optionText } from "../lib/sentence";
import { trpc } from "../lib/trpc";
import type { Concept, ConceptCategory, MessageOption } from "../lib/types";
import { useApp } from "../state/AppState";

const CLARIFY_QUESTIONS: Record<string, [string, string, string]> = {
  pain: ["Where is the pain?", "വേദന എവിടെയാണ്?", "दर्द कहाँ है?"],
  food: ["Which food?", "ഏത് ഭക്ഷണം?", "कौन सा खाना?"],
  drink: ["What would you like to drink?", "എന്ത് കുടിക്കണം?", "क्या पीना चाहेंगे?"],
  go: ["Where do you want to go?", "എവിടെ പോകണം?", "कहाँ जाना है?"],
};

export default function Speak() {
  const { settings, allConcepts, frequentConcepts, t, lang, outLang, announce, recordUsage, speakText } = useApp();
  const [category, setCategory] = useState<ConceptCategory>("core");
  const [tokens, setTokens] = useState<Concept[]>([]);
  const [clarify, setClarify] = useState<Concept | null>(null);
  const [options, setOptions] = useState<MessageOption[] | null>(null);
  const [pendingOption, setPendingOption] = useState<MessageOption | null>(null);
  const [override, setOverride] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const suggest = trpc.ai.suggest.useMutation({
    onSuccess: data => {
      setOptions(data.options);
      setAiError(null);
    },
    onError: () => setAiError(t("aiUnavailable")),
  });

  const sentence = useMemo(() => buildSentence(tokens), [tokens]);
  const previewText = override ?? (sentence ? sentence[outLang] : "");

  const visible = useMemo(() => {
    if (category === "custom") return allConcepts.filter(c => c.source !== "core");
    return allConcepts.filter(c => c.category === category);
  }, [allConcepts, category]);

  useEffect(() => {
    if (!settings.audioGuidance) return;
    const timer = window.setTimeout(() => void speakText(t("whatSay")), 600);
    return () => window.clearTimeout(timer);
  }, [settings.audioGuidance, speakText, t]);

  const addConcept = (concept: Concept) => {
    setOverride(null);
    setOptions(null);
    setTokens(prev => [...prev, concept]);
    recordUsage(concept.id);
    if (concept.clarifications?.length) setClarify(concept);
    if (settings.audioGuidance) void speakText(concept.labels[outLang]);
  };

  const removeToken = (index: number) => {
    setTokens(prev => prev.filter((_, i) => i !== index));
    setOverride(null);
    setOptions(null);
  };

  const undo = () => {
    setTokens(prev => prev.slice(0, -1));
    setOverride(null);
    setOptions(null);
  };

  const clear = () => {
    setTokens([]);
    setClarify(null);
    setOptions(null);
    setOverride(null);
    setAiError(null);
  };

  const askForMore = () => {
    if (!tokens.length) return;
    setAiError(null);
    suggest.mutate({ selected: tokens.map(c => c.labels.en), lang: outLang });
  };

  const clarifyOptions = clarify?.clarifications?.map(id => allConcepts.find(c => c.id === id)).filter((c): c is Concept => Boolean(c)) ?? [];
  const question = clarify ? CLARIFY_QUESTIONS[clarify.id] : undefined;

  return (
    <AppShell title={t("speak")}>
      <section aria-label={t("message")} className="panel sticky top-[60px] z-10 mb-3 p-3 shadow-sm">
        <div className="mb-2 flex min-h-[38px] flex-wrap items-center gap-1.5">
          {tokens.length ? (
            tokens.map((token, index) => (
              <button
                key={`${token.id}-${index}`}
                type="button"
                data-scan
                onClick={() => removeToken(index)}
                className="chip hover:border-destructive"
                aria-label={`${token.labels[lang]}, ${t("undo")}`}
              >
                <ConceptIcon concept={token} className="h-4 w-4" strokeWidth={2} />
                <span>{token.labels[lang]}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))
          ) : (
            <span className="text-sm font-medium text-muted-foreground">{t("messageHint")}</span>
          )}
        </div>
        <p aria-live="polite" lang={outLang} className="min-h-[2.4rem] text-[1.35rem] font-bold leading-snug">
          {previewText || "—"}
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button type="button" data-scan className="btn" onClick={undo} disabled={!tokens.length}>
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            {t("undo")}
          </button>
          <button type="button" data-scan className="btn" onClick={clear} disabled={!tokens.length}>
            <Trash2 className="h-5 w-5" aria-hidden="true" />
            {t("clear")}
          </button>
          <button
            type="button"
            data-scan
            className="btn"
            onClick={askForMore}
            disabled={!tokens.length || suggest.isPending}
          >
            <Wand2 className="h-5 w-5" aria-hidden="true" />
            {t("askAi")}
          </button>
          <button
            type="button"
            data-scan
            className="btn btn-primary"
            onClick={() => previewText && announce(previewText)}
            disabled={!previewText}
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            {t("sayIt")}
          </button>
        </div>
        {tokens.length > 1 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t("sentenceHint")}</p>
        ) : null}
      </section>

      {clarify ? (
        <section className="panel mb-3 border-primary/60 p-3" aria-label={question ? question[lang === "ml" ? 1 : lang === "hi" ? 2 : 0] : t("question")}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">
              {question ? question[lang === "ml" ? 1 : lang === "hi" ? 2 : 0] : t("question")}
            </h2>
            <button type="button" data-scan className="btn" onClick={() => setClarify(null)}>
              {t("justSayThis")}
            </button>
          </div>
          <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))" }}>
            {clarifyOptions.map(option => (
              <ConceptTile
                key={option.id}
                concept={option}
                lang={lang}
                showLabels={settings.showLabels}
                onSelect={child => {
                  setTokens(prev => [...prev, child]);
                  recordUsage(child.id);
                  setClarify(null);
                  setOverride(null);
                  setOptions(null);
                  void speakText(child.labels[outLang]);
                }}
              />
            ))}
            <button
              type="button"
              data-scan
              className="tile"
              onClick={() => setClarify(null)}
              aria-label={t("somethingElse")}
            >
              <Sparkles className="tile-icon" aria-hidden="true" />
              <span className="tile-label">{t("somethingElse")}</span>
            </button>
          </div>
        </section>
      ) : null}

      {options ? (
        <section className="panel mb-3 p-3" aria-label={t("aiSuggestions")}>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{t("aiSuggestions")}</h2>
            <button type="button" data-scan className="btn btn-ghost" onClick={() => setOptions(null)} aria-label={t("close")}>
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((option, index) => (
              <OptionTile
                key={index}
                option={option}
                lang={outLang}
                onSelect={chosen => {
                  // AI wording stays a suggestion until the person confirms it.
                  setPendingOption(chosen);
                }}
              />
            ))}
          </div>
        </section>
      ) : null}

      {pendingOption ? (
        <div className="mb-3">
          <MessagePreview
            option={pendingOption}
            lang={outLang}
            onConfirm={text => {
              setOverride(text);
              setOptions(null);
              setPendingOption(null);
              announce(text);
            }}
            onCancel={() => setPendingOption(null)}
          />
        </div>
      ) : null}

      {aiError ? (
        <p className="mb-3 rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground" role="status">
          {aiError}
        </p>
      ) : null}

      {frequentConcepts.length ? (
        <section className="mb-3" aria-label={t("suggestions")}>
          <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("suggestions")}</h2>
          <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))" }}>
            {frequentConcepts.map(concept => (
              <ConceptTile
                key={concept.id}
                concept={concept}
                lang={lang}
                showLabels={settings.showLabels}
                onSelect={addConcept}
              />
            ))}
          </div>
        </section>
      ) : null}

      <div
        className="mb-2 flex gap-1.5 overflow-x-auto pb-1"
        role="tablist"
        aria-label={t("choosePicture")}
      >
        {CATEGORY_ORDER.map(cat => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              data-scan
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat)}
              className={`btn shrink-0 px-3 text-sm ${active ? "btn-primary" : ""}`}
            >
              {t(cat)}
            </button>
          );
        })}
      </div>

      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${Math.min(settings.tilesPerRow, 4)}, minmax(0, 1fr))` }}
      >
        {visible.map(concept => (
          <ConceptTile
            key={concept.id}
            concept={concept}
            lang={lang}
            showLabels={settings.showLabels}
            selected={tokens.some(token => token.id === concept.id)}
            onSelect={addConcept}
          />
        ))}
      </div>

      {!visible.length ? (
        <p className="panel mt-2 p-4 text-center text-sm text-muted-foreground">
          {t("customWordHelp")}
        </p>
      ) : null}
    </AppShell>
  );
}
