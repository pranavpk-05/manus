import { ArrowLeft, Sparkles, Trash2, Volume2, Wand2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "../components/AppShell";
import { ConceptIcon } from "../components/ConceptIcon";
import { GesturePanel } from "../components/GesturePanel";
import { MessagePreview } from "../components/MessagePreview";
import { ConceptTile, OptionTile } from "../components/Tiles";
import { CATEGORY_ORDER } from "../lib/concepts";
import { detectAmbiguity, recommendForContext } from "../lib/graph";
import { buildSentence, optionText } from "../lib/sentence";
import { trpc } from "../lib/trpc";
import { CONTEXTS, type CommunicationContext, type Concept, type ConceptCategory, type Labels, type MessageOption } from "../lib/types";
import { useApp } from "../state/AppState";

type BoardTab = ConceptCategory | "packs" | "shortcuts" | "gestures";

const CLARIFY_QUESTIONS: Record<string, [string, string, string]> = {
  pain: ["Where is the pain?", "വേദന എവിടെയാണ്?", "दर्द कहाँ है?"],
  food: ["Which food?", "ഏത് ഭക്ഷണം?", "कौन सा खाना?"],
  drink: ["What would you like to drink?", "എന്ത് കുടിക്കണം?", "क्या पीना चाहेंगे?"],
  go: ["Where do you want to go?", "എവിടെ പോകണം?", "कहाँ जाना है?"],
};

const REASON_KEYS: Record<string, string> = {
  "Common need here": "recCommon",
  "You often choose this here": "recOften",
  "You chose this here before": "recBefore",
  "Used recently": "recRecent",
  "Ready to practise": "recDue",
  "You have practised this": "recPractised",
};

function reasonText(reason: string, t: (key: string) => string): string {
  return REASON_KEYS[reason] ? t(REASON_KEYS[reason]) : reason;
}

export default function Speak() {
  const {
    settings,
    allConcepts,
    frequentConcepts,
    t,
    lang,
    outLang,
    announce,
    recordUsage,
    speakText,
    packs,
    shortcuts,
    associations,
    usage,
    progress,
    logInteraction,
  } = useApp();
  const [category, setCategory] = useState<BoardTab>("core");
  const [context, setContext] = useState<CommunicationContext | null>(null);
  const [suggestionsOff, setSuggestionsOff] = useState(false);
  const [repairDismissed, setRepairDismissed] = useState<string | null>(null);
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);
  const [tokens, setTokens] = useState<Concept[]>([]);
  const [acceptedTokens, setAcceptedTokens] = useState<boolean[]>([]);
  const [clarify, setClarify] = useState<Concept | null>(null);
  const [options, setOptions] = useState<MessageOption[] | null>(null);
  const [pendingOption, setPendingOption] = useState<MessageOption | null>(null);
  const [override, setOverride] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  // Only the newest suggestion request may update the list; an older reply
  // that arrives late is dropped instead of showing wording for another sentence.
  const suggestSeq = useRef(0);

  const suggest = trpc.ai.suggest.useMutation({
    onMutate: () => ({ seq: suggestSeq.current }),
    onSuccess: (data, _input, context) => {
      if (context?.seq !== suggestSeq.current) return;
      setOptions(data.options);
      setAiError(null);
    },
    onError: (_error, _input, context) => {
      if (context?.seq !== suggestSeq.current) return;
      setAiError(t("aiUnavailable"));
    },
  });

  const sentence = useMemo(() => buildSentence(tokens), [tokens]);
  const previewText = override ?? (sentence ? sentence[outLang] : "");

  const visible = useMemo(() => {
    if (category === "packs" || category === "shortcuts" || category === "gestures") return [];
    if (category === "custom") return allConcepts.filter(c => c.source !== "core");
    return allConcepts.filter(c => c.category === category);
  }, [allConcepts, category]);

  const selectedPack = packs.find(p => p.id === selectedPackId) ?? packs[0] ?? null;
  const startedAt = useRef<number | null>(null);

  const recommendations = useMemo(() => {
    if (!context) return [];
    return recommendForContext(
      context,
      allConcepts,
      associations,
      usage,
      progress,
      { exclude: tokens.map(token => token.id), limit: 8 }
    );
  }, [context, allConcepts, associations, usage, progress, tokens]);

  const repair = useMemo(() => {
    if (!tokens.length || override) return null;
    const found = detectAmbiguity(tokens);
    if (!found) return null;
    const signature = tokens.map(token => token.id).join("+");
    if (repairDismissed === signature) return null;
    return { ...found, signature };
  }, [tokens, override, repairDismissed]);

  /** A pack phrase is a complete utterance, stored as a fixed-label concept. */
  const addPhrase = (labels: Labels, icon: string, id: string) => {
    suggestSeq.current += 1;
    const concept: Concept = {
      id,
      role: "phrase",
      category: "custom",
      icon,
      labels,
      fixed: labels,
      source: "custom",
      approved: true,
    };
    setOverride(labels[outLang]);
    setOptions(null);
    setTokens([concept]);
    setAcceptedTokens([false]);
    startedAt.current = startedAt.current ?? Date.now();
    logInteraction("select", labels.en, { context: context ?? undefined });
    if (settings.audioGuidance) void speakText(labels[outLang]);
  };

  useEffect(() => {
    if (!settings.audioGuidance) return;
    const timer = window.setTimeout(() => void speakText(t("whatSay")), 600);
    return () => window.clearTimeout(timer);
  }, [settings.audioGuidance, speakText, t]);

  const addConcept = (concept: Concept, acceptedFromSuggestion = false) => {
    suggestSeq.current += 1;
    setOverride(null);
    setOptions(null);
    setTokens(prev => [...prev, concept]);
    setAcceptedTokens(prev => [...prev, acceptedFromSuggestion]);
    startedAt.current = startedAt.current ?? Date.now();
    logInteraction("select", concept.labels.en, { context: context ?? undefined });
    if (concept.clarifications?.length) setClarify(concept);
    if (settings.audioGuidance) void speakText(concept.labels[outLang]);
  };

  const removeToken = (index: number) => {
    suggestSeq.current += 1;
    setTokens(prev => prev.filter((_, i) => i !== index));
    setAcceptedTokens(prev => prev.filter((_, i) => i !== index));
    setOverride(null);
    setOptions(null);
  };

  const undo = () => {
    suggestSeq.current += 1;
    setTokens(prev => prev.slice(0, -1));
    setAcceptedTokens(prev => prev.slice(0, -1));
    setOverride(null);
    setOptions(null);
  };

  const clear = () => {
    suggestSeq.current += 1;
    startedAt.current = null;
    setTokens([]);
    setAcceptedTokens([]);
    setClarify(null);
    setOptions(null);
    setOverride(null);
    setAiError(null);
  };

  const chooseContext = (next: CommunicationContext) => {
    const value = context === next ? null : next;
    setContext(value);
    setRepairDismissed(null);
    if (value) {
      // Store a stable identifier rather than the current interface language,
      // so the replay log does not mix languages when the person switches.
      logInteraction("recommendation", `Context: ${value}`, { context: value });
    }
  };

  const sayMessage = () => {
    if (!previewText) return;
    const duration = startedAt.current ? Date.now() - startedAt.current : undefined;
    // Only a message the person actually speaks becomes a usage event or a
    // graph association. Merely tapping and then removing a tile does not.
    const seen = new Set<string>();
    tokens.forEach((token, index) => {
      if (seen.has(token.id)) return;
      seen.add(token.id);
      const accepted = Boolean(acceptedTokens[index]);
      recordUsage(token.id, { context: context ?? undefined, accepted });
      if (accepted) logInteraction("recommendation-accepted", token.labels.en, { context: context ?? undefined });
    });
    logInteraction("say", previewText, { context: context ?? undefined, durationMs: duration });
    startedAt.current = null;
    announce(previewText);
  };

  const askForMore = () => {
    if (!tokens.length) return;
    setAiError(null);
    suggestSeq.current += 1;
    suggest.mutate({ selected: tokens.map(c => c.labels.en), lang: outLang });
  };

  const clarifyOptions = clarify?.clarifications?.map(id => allConcepts.find(c => c.id === id)).filter((c): c is Concept => Boolean(c)) ?? [];
  const question = clarify ? CLARIFY_QUESTIONS[clarify.id] : undefined;

  return (
    <AppShell title={t("speak")}>
      <h1 className="sr-only">{t("speak")}</h1>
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
            onClick={sayMessage}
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

      <section className="mb-3" aria-label={t("whereAreYou")}>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("whereAreYou")}</h2>
          {context ? (
            <button type="button" data-scan className="btn btn-ghost px-2 py-1 text-xs" onClick={() => setSuggestionsOff(value => !value)}>
              {suggestionsOff ? t("showSuggestions") : t("turnOffSuggestions")}
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CONTEXTS.map(item => (
            <button
              key={item.id}
              type="button"
              data-scan
              aria-pressed={context === item.id}
              onClick={() => chooseContext(item.id)}
              className={`btn shrink-0 px-3 text-sm ${context === item.id ? "btn-primary" : ""}`}
            >
              {t(item.key)}
            </button>
          ))}
        </div>
        {context && !suggestionsOff ? (
          <div className="panel mt-2 p-3">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("forThisMoment")}</h3>
            {recommendations.length ? (
              <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))" }}>
                {recommendations.map(item => (
                  <button
                    key={item.concept.id}
                    type="button"
                    data-scan
                    className="tile"
                    aria-label={`${item.concept.labels[lang]}. ${reasonText(item.reason, t)}`}
                    onClick={() => addConcept(item.concept, true)}
                  >
                    <ConceptIcon concept={item.concept} className="tile-icon" />
                    {settings.showLabels ? <span className="tile-label">{item.concept.labels[lang]}</span> : null}
                    <span className="line-clamp-2 text-xs font-medium leading-tight text-muted-foreground">
                      {reasonText(item.reason, t)}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{t("customWordHelp")}</p>
            )}
          </div>
        ) : null}
      </section>

      {repair && !clarify ? (
        <section className="panel mb-3 border-primary/60 p-3" aria-label={t(repair.questionKey)}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t(repair.questionKey)}</h2>
            <button type="button" data-scan className="btn" onClick={() => setRepairDismissed(repair.signature)}>
              {t("sayAsIs")}
            </button>
          </div>
          <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))" }}>
            {repair.options
              .map(id => allConcepts.find(concept => concept.id === id))
              .filter((concept): concept is Concept => Boolean(concept))
              .map(concept => (
                <ConceptTile
                  key={concept.id}
                  concept={concept}
                  lang={lang}
                  showLabels={settings.showLabels}
                  onSelect={child => {
                    addConcept(child);
                    logInteraction("repair", `Repair → ${child.labels.en}`, { context: context ?? undefined });
                    setRepairDismissed(null);
                  }}
                />
              ))}
          </div>
        </section>
      ) : null}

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
                  setAcceptedTokens(prev => [...prev, false]);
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
                lang={lang}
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
            lang={lang}
            spokenText={pendingOption[`text_${outLang}` as "text_en"]}
            spokenLang={outLang}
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

      <nav
        className="mb-2 flex gap-1.5 overflow-x-auto pb-1"
        aria-label={t("choosePicture")}
      >
        {CATEGORY_ORDER.map(cat => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              data-scan
              aria-pressed={active}
              onClick={() => setCategory(cat)}
              className={`btn shrink-0 px-3 text-sm ${active ? "btn-primary" : ""}`}
            >
              {t(cat)}
            </button>
          );
        })}
        {packs.length ? (
          <button
            type="button"
            data-scan
            aria-pressed={category === "packs"}
            onClick={() => setCategory("packs")}
            className={`btn shrink-0 px-3 text-sm ${category === "packs" ? "btn-primary" : ""}`}
          >
            {t("packs")}
          </button>
        ) : null}
        {settings.gestureEnabled ? (
          <button
            type="button"
            data-scan
            aria-pressed={category === "gestures"}
            onClick={() => setCategory("gestures")}
            className={`btn shrink-0 px-3 text-sm ${category === "gestures" ? "btn-primary" : ""}`}
          >
            {t("gestures")}
          </button>
        ) : null}
        {shortcuts.length ? (
          <button
            type="button"
            data-scan
            aria-pressed={category === "shortcuts"}
            onClick={() => setCategory("shortcuts")}
            className={`btn shrink-0 px-3 text-sm ${category === "shortcuts" ? "btn-primary" : ""}`}
          >
            {t("addShortcut")}
          </button>
        ) : null}
      </nav>

      {category === "packs" ? (
        <section aria-label={t("situationPacks")}>
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
            {packs.map(pack => (
              <button
                key={pack.id}
                type="button"
                data-scan
                aria-pressed={selectedPack?.id === pack.id}
                className={`btn shrink-0 px-3 text-sm ${selectedPack?.id === pack.id ? "btn-primary" : ""}`}
                onClick={() => setSelectedPackId(pack.id)}
              >
                {pack.title}
              </button>
            ))}
          </div>
          {selectedPack ? (
            <div className="grid gap-3">
              {selectedPack.groups.map(group => (
                <div key={group.name}>
                  <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{group.name}</h2>
                  <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(settings.tilesPerRow, 4)}, minmax(0, 1fr))` }}>
                    {group.phrases.map(phrase => (
                      <button
                        key={phrase.id}
                        type="button"
                        data-scan
                        className="tile"
                        aria-label={phrase.phrase[outLang]}
                        onClick={() => addPhrase(phrase.phrase, phrase.icon, `pack-${selectedPack.id}-${phrase.id}`)}
                      >
                        <ConceptIcon icon={phrase.icon} className="tile-icon" />
                        {settings.showLabels ? <span className="tile-label">{phrase.labels[lang]}</span> : null}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {selectedPack.likelyQuestions.length ? (
                <details className="panel p-3">
                  <summary className="cursor-pointer text-sm font-bold">{t("likelyQuestions")}</summary>
                  <ul className="mt-2 grid gap-1 text-sm">
                    {selectedPack.likelyQuestions.map((q, i) => (
                      <li key={i} className="rounded-lg border border-border p-2">
                        {q.question[outLang]}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : category === "gestures" ? (
        <GesturePanel />
      ) : category === "shortcuts" ? (
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(settings.tilesPerRow, 4)}, minmax(0, 1fr))` }}>
          {shortcuts.map(shortcut => (
            <button
              key={shortcut.id}
              type="button"
              data-scan
              className="tile"
              aria-label={shortcut.phrase[outLang]}
              onClick={() => addPhrase(shortcut.phrase, shortcut.icon, shortcut.id)}
            >
              <ConceptIcon icon={shortcut.icon} className="tile-icon" />
              {settings.showLabels ? <span className="tile-label">{shortcut.label[lang]}</span> : null}
            </button>
          ))}
        </div>
      ) : (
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
      )}

      {!visible.length && category !== "packs" && category !== "shortcuts" && category !== "gestures" ? (
        <p className="panel mt-2 p-4 text-center text-sm text-muted-foreground">
          {t("customWordHelp")}
        </p>
      ) : null}
    </AppShell>
  );
}
