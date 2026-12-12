import { Ear, MessageSquareQuote, Mic, RotateCcw, Square, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { AppShell } from "../components/AppShell";
import { ConceptIcon } from "../components/ConceptIcon";
import { MessagePreview } from "../components/MessagePreview";
import { startRecording, transcribe, type Recorder } from "../lib/speech";
import { trpc } from "../lib/trpc";
import type { ConversationTurn, Lang, MessageOption, RespondResult } from "../lib/types";
import { useApp } from "../state/AppState";

type Stage = "idle" | "consent" | "listening" | "transcribing" | "review" | "analyzing" | "answers";

const HISTORY_LIMIT = 8;

interface SimpleStep {
  text_en: string;
  text_ml: string;
  text_hi: string;
  icon: string;
  important: boolean;
}

interface SimpleResult {
  summary: string;
  steps: SimpleStep[];
  preserved: string[];
}

function UnderstandPanel() {
  const { t, lang, outLang, speakText, logInteraction } = useApp();
  const [text, setText] = useState("");
  const [result, setResult] = useState<SimpleResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestSeq = useRef(0);
  const simplify = trpc.ai.simplify.useMutation();

  const submit = () => {
    const requestId = ++requestSeq.current;
    simplify.mutate(
      { text: text.trim(), lang },
      {
        onSuccess: data => {
          if (requestId !== requestSeq.current) return;
          setResult(data as SimpleResult);
          setError(null);
          logInteraction("understand", t("eventUnderstand"));
        },
        onError: () => {
          if (requestId !== requestSeq.current) return;
          setResult(null);
          setError(t("understandOffline"));
        },
      }
    );
  };

  return (
    <details className="panel p-4">
      <summary className="cursor-pointer text-base font-bold">{t("understandLong")}</summary>
      <p className="mt-1 text-sm text-muted-foreground">{t("understandLongHelp")}</p>
      <textarea
        value={text}
        onChange={event => {
          requestSeq.current += 1;
          setText(event.target.value);
          setResult(null);
          setError(null);
        }}
        rows={3}
        maxLength={1200}
        aria-label={t("understandLong")}
        className="mt-2 w-full rounded-xl border border-input bg-card p-3 text-base"
      />
      <p className="mt-1 text-right text-xs text-muted-foreground" aria-live="polite">
        {1200 - text.length} {t("charactersLeft")}
      </p>
      <button
        type="button"
        data-scan
        className="btn btn-primary mt-2 w-full sm:w-auto"
        onClick={submit}
        disabled={text.trim().length < 8 || simplify.isPending}
      >
        {simplify.isPending ? t("simplifying") : t("makeSimple")}
      </button>
      {error ? (
        <p className="mt-2 rounded-lg border border-border bg-card p-2 text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {result ? (
        <div className="mt-3">
          <p className="text-lg font-bold" lang={lang}>
            {result.summary}
          </p>
          <h3 className="mt-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("understandSteps")}</h3>
          <ol className="mt-1 grid gap-2">
            {result.steps.map((step, index) => (
              <li key={index} className={`flex items-center gap-2 rounded-xl border p-2 ${step.important ? "border-primary" : "border-border"}`}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {index + 1}
                </span>
                <ConceptIcon icon={step.icon} className="h-6 w-6 shrink-0" />
                <span className="min-w-0 flex-1 text-base font-medium" lang={outLang}>
                  {step[`text_${outLang}` as "text_en"]}
                </span>
                <button
                  type="button"
                  data-scan
                  className="btn btn-ghost px-2 py-1"
                  aria-label={`${t("listenAgain")}: ${step[`text_${outLang}` as "text_en"]}`}
                  onClick={() => void speakText(step[`text_${outLang}` as "text_en"], outLang)}
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
          {result.preserved.length ? (
            <div className="mt-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("keptConditions")}</h3>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {result.preserved.map((item, index) => (
                  <li key={index} className="chip" lang={lang}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-semibold">{t("showOriginal")}</summary>
            <p className="mt-1 whitespace-pre-wrap text-muted-foreground" lang={lang}>
              {text}
            </p>
          </details>
        </div>
      ) : null}
    </details>
  );
}

export default function Respond() {
  const { t, lang, outLang, partnerLang, announce, speakText, allConcepts } = useApp();
  const [, navigate] = useLocation();
  const [stage, setStage] = useState<Stage>("idle");
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<RespondResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [repairOptions, setRepairOptions] = useState<MessageOption[] | null>(null);
  const [lastSpoken, setLastSpoken] = useState<string | null>(null);
  const [pending, setPending] = useState<MessageOption | null>(null);
  const [heardLang, setHeardLang] = useState<Lang | null>(null);
  const [conversation, setConversation] = useState(false);
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const recorderRef = useRef<Recorder | null>(null);
  // Every analysis gets a sequence number. A reply that belongs to an older
  // question is dropped instead of replacing the answers on screen.
  const respondSeq = useRef(0);
  const repairSeq = useRef(0);

  const respond = trpc.ai.respond.useMutation();
  const repair = trpc.ai.repair.useMutation();

  useEffect(() => {
    if (stage !== "listening") return;
    setSeconds(0);
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    return () => recorderRef.current?.cancel();
  }, []);

  const startListening = async (asConversation = conversation) => {
    setError(null);
    setRepairOptions(null);
    setPending(null);
    if (!asConversation) {
      setResult(null);
      setTranscript("");
      setLastSpoken(null);
    }
    try {
      recorderRef.current = await startRecording();
      setStage("listening");
    } catch {
      setError(t("micDenied"));
      setStage(asConversation ? "answers" : "idle");
    }
  };

  const stopListening = async () => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (!recorder) return;
    setStage("transcribing");
    const blob = await recorder.stop();
    if (!blob || blob.size < 1200) {
      setError(t("noMic"));
      setStage(conversation ? "answers" : "idle");
      return;
    }
    // The partner's language is independent of the screen and of the reply voice.
    const outcome = await transcribe(blob, partnerLang);
    if (!outcome.ok || !outcome.text) {
      setError(t("aiUnavailable"));
      setStage(conversation ? "answers" : "idle");
      return;
    }
    const spokenLang = outcome.lang ?? (partnerLang === "auto" ? outLang : partnerLang);
    setHeardLang(spokenLang);
    setTranscript(outcome.text);
    if (conversation) {
      const turn: ConversationTurn = { id: crypto.randomUUID(), role: "partner", text: outcome.text, lang: spokenLang, at: Date.now() };
      const nextTurns = [...turns, turn].slice(-HISTORY_LIMIT);
      setTurns(nextTurns);
      analyze(outcome.text, nextTurns, spokenLang);
    } else {
      setStage("review");
    }
  };

  const historyText = (list: ConversationTurn[]) =>
    list
      .slice(-HISTORY_LIMIT)
      .map(turn => `${turn.role === "partner" ? "Partner" : "Me"}: ${turn.text}`)
      .join("\n");

  const analyze = (text: string, list: ConversationTurn[] = turns, spokenLang?: Lang) => {
    const clean = text.trim();
    if (!clean) return;
    const seq = ++respondSeq.current;
    setStage("analyzing");
    setError(null);
    respond.mutate(
      {
        transcript: clean,
        // Ask for wording in the language the partner actually used, not the screen language.
        lang: spokenLang ?? (partnerLang === "auto" ? outLang : partnerLang),
        knownWords: allConcepts.slice(0, 40).map(c => c.labels.en),
        history: conversation ? historyText(list) : undefined,
      },
      {
        onSuccess: data => {
          if (seq !== respondSeq.current) return;
          if (!data) {
            setError(t("aiUnavailable"));
            setStage(conversation ? "answers" : "review");
            return;
          }
          setResult(data);
          setStage("answers");
          void speakText(data[`simplified_${outLang}` as "simplified_en"]);
        },
        onError: err => {
          if (seq !== respondSeq.current) return;
          setError(err.message || t("aiUnavailable"));
          setStage(conversation ? "answers" : "review");
        },
      }
    );
  };

  const confirmAnswer = (option: MessageOption) => {
    const text = option[`text_${outLang}` as "text_en"];
    setLastSpoken(text);
    setRepairOptions(null);
    if (conversation) {
      const turn: ConversationTurn = { id: crypto.randomUUID(), role: "me", text, lang: outLang, at: Date.now() };
      setTurns(prev => [...prev, turn].slice(-HISTORY_LIMIT));
    }
    announce(text);
    setPending(null);
  };

  const askRepair = (replyText: string) => {
    if (!lastSpoken || !replyText.trim()) return;
    const seq = ++repairSeq.current;
    repair.mutate(
      { sentMessage: lastSpoken, partnerReply: replyText.trim(), lang: outLang },
      {
        onSuccess: data => {
          if (seq !== repairSeq.current) return;
          if (data?.options?.length) setRepairOptions(data.options);
          else setError(t("aiUnavailable"));
        },
        onError: () => {
          if (seq === repairSeq.current) setError(t("aiUnavailable"));
        },
      }
    );
  };

  const reset = () => {
    respondSeq.current += 1;
    repairSeq.current += 1;
    setStage("idle");
    setTranscript("");
    setResult(null);
    setError(null);
    setRepairOptions(null);
    setLastSpoken(null);
    setTyped("");
    setPending(null);
    setConversation(false);
    setTurns([]);
    setHeardLang(null);
  };

  const refusal: MessageOption = { text_en: "No, thank you", text_ml: "വേണ്ട, നന്ദി", text_hi: "नहीं, धन्यवाद", icon: "no" };
  const other: MessageOption = { text_en: "Something else", text_ml: "മറ്റെന്തെങ്കിലും", text_hi: "कुछ और", icon: "help" };
  const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const reserved = new Set([normalize(refusal.text_en), normalize(other.text_en)]);
  const aiOptions = (result?.options ?? []).filter(
    option => {
      const key = normalize(option.text_en);
      return !reserved.has(key) && !key.startsWith("nothankyou") && !key.includes("somethingelse");
    },
  );

  return (
    <AppShell title={t("respond")} wide>
      <h1 className="sr-only">{t("respond")}</h1>
      {stage === "idle" ? (
        <div className="grid gap-3">
          <section className="panel flex flex-col items-center gap-4 p-6 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--module-respond)_14%,transparent)] text-[var(--module-respond)]">
              <Ear className="h-10 w-10" aria-hidden="true" />
            </span>
            <h2 className="text-2xl font-extrabold">{t("respondHeading")}</h2>
            <p className="max-w-md text-base text-muted-foreground">{t("respondDesc")}</p>
            <button type="button" data-scan className="btn btn-primary btn-lg w-full max-w-sm" onClick={() => startListening(false)}>
              <Mic className="h-6 w-6" aria-hidden="true" />
              {t("listenNow")}
            </button>
            <button type="button" data-scan className="btn btn-lg w-full max-w-sm" onClick={() => setStage("consent")}>
              <MessageSquareQuote className="h-6 w-6" aria-hidden="true" />
              {t("conversationStart")}
            </button>
          </section>

          <section className="panel p-4">
            <label htmlFor="typed-question" className="mb-1 block text-sm font-semibold">
              {t("typeQuestion")}
            </label>
            <textarea
              id="typed-question"
              value={typed}
              onChange={event => setTyped(event.target.value)}
              rows={2}
              className="w-full rounded-xl border border-input bg-card p-3 text-base"
              placeholder={t("whatTheySaid")}
            />
            <button
              type="button"
              data-scan
              className="btn btn-lg mt-2 w-full"
              onClick={() => {
                setTranscript(typed);
                analyze(typed, []);
              }}
              disabled={!typed.trim()}
            >
              <MessageSquareQuote className="h-5 w-5" aria-hidden="true" />
              {t("showAnswers")}
            </button>
          </section>

          <UnderstandPanel />

          {error ? <p className="panel p-3 text-sm text-muted-foreground" role="status">{error}</p> : null}
        </div>
      ) : null}

      {stage === "consent" ? (
        <section className="panel p-5">
          <h2 className="text-xl font-bold">{t("conversation")}</h2>
          <p className="mt-2 text-base text-muted-foreground">{t("conversationConsent")}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              data-scan
              className="btn btn-primary btn-lg"
              onClick={() => {
                setConversation(true);
                setTurns([]);
                setResult(null);
                setTranscript("");
                setLastSpoken(null);
                void startListening(true);
              }}
            >
              <Mic className="h-5 w-5" aria-hidden="true" />
              {t("conversationStart")}
            </button>
            <button type="button" data-scan className="btn btn-lg" onClick={() => setStage("idle")}>
              <X className="h-5 w-5" aria-hidden="true" />
              {t("close")}
            </button>
          </div>
        </section>
      ) : null}

      {stage === "listening" ? (
        <section className="panel flex flex-col items-center gap-4 p-8 text-center">
          <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--module-respond)_16%,transparent)] text-[var(--module-respond)]">
            <Mic className="h-11 w-11" aria-hidden="true" />
          </span>
          <p className="text-xl font-bold" role="status" aria-live="polite">
            {t("listening")} {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </p>
          <button type="button" data-scan className="btn btn-primary btn-lg w-full max-w-sm" onClick={stopListening}>
            <Square className="h-5 w-5" aria-hidden="true" />
            {t("stopListening")}
          </button>
          <button
            type="button"
            data-scan
            className="btn"
            onClick={() => {
              recorderRef.current?.cancel();
              recorderRef.current = null;
              setStage(conversation ? "answers" : "idle");
            }}
          >
            {t("close")}
          </button>
        </section>
      ) : null}

      {stage === "transcribing" ? (
        <p className="panel p-6 text-center text-lg font-semibold" role="status" aria-live="polite">
          {t("loading")}
        </p>
      ) : null}

      {stage === "review" ? (
        <section className="panel p-4">
          <label htmlFor="heard-text" className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
            {t("whatTheySaid")}
          </label>
          <textarea
            id="heard-text"
            value={transcript}
            onChange={event => setTranscript(event.target.value)}
            rows={3}
            className="mt-1 w-full rounded-xl border border-input bg-card p-3 text-lg"
            lang={heardLang ?? undefined}
          />
          <p className="mt-1 text-sm text-muted-foreground">{t("typeQuestion")}</p>
          {error ? <p className="mt-2 text-sm text-destructive" role="alert">{error}</p> : null}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button type="button" data-scan className="btn btn-primary btn-lg" onClick={() => analyze(transcript, [], heardLang ?? undefined)} disabled={!transcript.trim()}>
              {t("showAnswers")}
            </button>
            <button type="button" data-scan className="btn btn-lg" onClick={reset}>
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              {t("tryAgain")}
            </button>
          </div>
        </section>
      ) : null}

      {stage === "analyzing" ? (
        <p className="panel p-6 text-center text-lg font-semibold" role="status" aria-live="polite">
          {t("preparingAnswers")}
        </p>
      ) : null}

      {stage === "answers" && (result || conversation) ? (
        <div className="grid gap-3">
          {error ? (
            <p className="panel p-3 text-sm text-destructive" role="alert">{error}</p>
          ) : null}
          {conversation ? (
            <section className="panel p-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("conversation")}</p>
                <button type="button" data-scan className="btn btn-ghost" onClick={reset}>
                  <X className="h-4 w-4" aria-hidden="true" />
                  {t("conversationEnd")}
                </button>
              </div>
              {turns.length ? (
                <ol className="mt-2 grid gap-1 text-sm">
                  {turns.slice(-4).map(turn => (
                    <li key={turn.id} className={turn.role === "me" ? "font-semibold" : "text-muted-foreground"} lang={turn.lang}>
                      {turn.role === "me" ? "→ " : "← "}
                      {turn.text}
                    </li>
                  ))}
                </ol>
              ) : null}
              <div className="mt-3 grid gap-2">
                <label htmlFor="typed-turn" className="text-sm font-semibold">{t("typeQuestion")}</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="typed-turn"
                    type="text"
                    value={typed}
                    onChange={event => setTyped(event.target.value)}
                    onKeyDown={event => {
                      if (event.key === "Enter" && typed.trim()) {
                        const text = typed.trim();
                        const turn: ConversationTurn = { id: crypto.randomUUID(), role: "partner", text, lang: outLang, at: Date.now() };
                        const nextTurns = [...turns, turn].slice(-HISTORY_LIMIT);
                        setTurns(nextTurns);
                        setTyped("");
                        setHeardLang(null);
                        setTranscript(text);
                        analyze(text, nextTurns, outLang);
                      }
                    }}
                    placeholder={t("whatTheySaid")}
                    className="min-h-[52px] flex-1 rounded-xl border border-input bg-card px-3 text-lg"
                  />
                  <button
                    type="button"
                    data-scan
                    className="btn"
                    disabled={!typed.trim()}
                    onClick={() => {
                      const text = typed.trim();
                      if (!text) return;
                      const turn: ConversationTurn = { id: crypto.randomUUID(), role: "partner", text, lang: outLang, at: Date.now() };
                      const nextTurns = [...turns, turn].slice(-HISTORY_LIMIT);
                      setTurns(nextTurns);
                      setTyped("");
                      setHeardLang(null);
                      setTranscript(text);
                      analyze(text, nextTurns, outLang);
                    }}
                  >
                    {t("showAnswers")}
                  </button>
                </div>
              </div>
            </section>
          ) : null}

          {result ? (
            <section className="panel p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("question")}</p>
              <div className="mt-1 flex items-start justify-between gap-3">
                <p className="text-2xl font-bold leading-snug" lang={lang}>
                  {result[`simplified_${lang}` as "simplified_en"]}
                </p>
                <button
                  type="button"
                  data-scan
                  className="btn shrink-0"
                  aria-label={t("listenAgain")}
                  onClick={() => speakText(result[`simplified_${outLang}` as "simplified_en"])}
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">
                  {t("original")}
                  {heardLang ? ` · ${t("partnerLangDetected")}: ${heardLang.toUpperCase()}` : ""}
                </summary>
                <p className="mt-1 text-sm" lang={heardLang ?? undefined}>{transcript}</p>
              </details>
            </section>
          ) : null}

          {pending ? (
            <MessagePreview
              option={pending}
              lang={lang}
              spokenText={pending[`text_${outLang}` as "text_en"]}
              spokenLang={outLang}
              onConfirm={() => confirmAnswer(pending)}
              onCancel={() => setPending(null)}
            />
          ) : (
            <section aria-label={t("answers")}>
              <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("answers")}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {aiOptions.map((option, index) => (
                  <button
                    key={index}
                    type="button"
                    data-scan
                    onClick={() => setPending(option)}
                    className="tile min-h-[64px]"
                    aria-label={`${option[`text_${lang}` as "text_en"]} — ${t("willSay")}: ${option[`text_${outLang}` as "text_en"]}`}
                  >
                    <span className="tile-label" lang={lang}>{option[`text_${lang}` as "text_en"]}</span>
                  </button>
                ))}
                <button type="button" data-scan onClick={() => setPending(refusal)} className="tile min-h-[64px]">
                  <span className="tile-label" lang={lang}>{refusal[`text_${lang}` as "text_en"]}</span>
                </button>
                <button
                  type="button"
                  data-scan
                  onClick={() => navigate("/speak")}
                  className="tile min-h-[64px]"
                >
                  <span className="tile-label" lang={lang}>{other[`text_${lang}` as "text_en"]}</span>
                </button>
              </div>
            </section>
          )}

          <section className="grid gap-2 sm:grid-cols-2">
            {conversation ? (
              <button type="button" data-scan className="btn btn-primary btn-lg" onClick={() => startListening(true)}>
                <Mic className="h-5 w-5" aria-hidden="true" />
                {t("conversationTurn")}
              </button>
            ) : null}
            <button type="button" data-scan className="btn btn-lg" onClick={() => navigate("/speak")}>
              {t("showBoard")}
            </button>
            <button type="button" data-scan className="btn btn-lg" onClick={reset}>
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              {t("listenAgain")}
            </button>
          </section>

          {lastSpoken ? (
            <RepairPanel
              label={t("partnerReply")}
              placeholder={t("whatTheyReplied")}
              submitLabel={t("clarify")}
              options={repairOptions}
              onAsk={askRepair}
              onUse={option => setPending(option)}
              partnerLang={partnerLang}
              lang={outLang}
            />
          ) : null}
        </div>
      ) : null}
    </AppShell>
  );
}

function RepairPanel({
  label,
  placeholder,
  submitLabel,
  options,
  onAsk,
  onUse,
  lang,
  partnerLang,
}: {
  label: string;
  placeholder: string;
  submitLabel: string;
  options: MessageOption[] | null;
  onAsk: (text: string) => void;
  onUse: (option: MessageOption) => void;
  lang: Lang;
  partnerLang: Lang | "auto";
}) {
  const { t } = useApp();
  const [value, setValue] = useState("");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<Recorder | null>(null);

  const start = async () => {
    setError(null);
    try {
      recorderRef.current = await startRecording();
      setRecording(true);
    } catch {
      setRecording(false);
      setError(t("micDenied"));
    }
  };

  const stop = async () => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (!recorder) return;
    setRecording(false);
    setBusy(true);
    setError(null);
    try {
      const blob = await recorder.stop();
      if (!blob || blob.size <= 1200) {
        setError(t("noMic"));
      } else {
        const outcome = await transcribe(blob, partnerLang);
        if (outcome.ok && outcome.text) {
          setValue(outcome.text);
          onAsk(outcome.text);
        } else {
          setError(t("aiUnavailable"));
        }
      }
    } catch {
      setError(t("noMic"));
    }
    setBusy(false);
  };

  return (
    <section className="panel p-4">
      <h2 className="text-base font-bold">{label}</h2>
      <textarea
        value={value}
        onChange={event => setValue(event.target.value)}
        rows={2}
        aria-label={placeholder}
        placeholder={placeholder}
        className="mt-1 w-full rounded-xl border border-input bg-card p-3 text-base"
      />
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <button type="button" data-scan className="btn" onClick={recording ? stop : start} disabled={busy}>
          {recording ? <Square className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
          {recording ? t("stopListening") : t("listenNow")}
        </button>
        <button type="button" data-scan className="btn" onClick={() => onAsk(value)} disabled={!value.trim() || busy}>
          {busy ? t("loading") : submitLabel}
        </button>
      </div>
      {error ? (
        <p className="mt-2 rounded-lg border border-border bg-card p-2 text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {options?.length ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {options.map((option, index) => (
            <button key={index} type="button" data-scan onClick={() => onUse(option)} className="tile min-h-[64px]">
              <span className="tile-label" lang={lang}>{option[`text_${lang}` as "text_en"]}</span>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
