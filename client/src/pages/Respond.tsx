import { Ear, MessageSquareQuote, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { AppShell } from "../components/AppShell";
import { OptionTile } from "../components/Tiles";
import { startRecording, transcribe, type Recorder } from "../lib/speech";
import { trpc } from "../lib/trpc";
import type { Lang, MessageOption, RespondResult } from "../lib/types";
import { useApp } from "../state/AppState";

type Stage = "idle" | "listening" | "transcribing" | "review" | "analyzing" | "answers";

export default function Respond() {
  const { t, lang, outLang, announce, speakText, allConcepts } = useApp();
  const [, navigate] = useLocation();
  const [stage, setStage] = useState<Stage>("idle");
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<RespondResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [repairOptions, setRepairOptions] = useState<MessageOption[] | null>(null);
  const [lastSpoken, setLastSpoken] = useState<string | null>(null);
  const recorderRef = useRef<Recorder | null>(null);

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

  const startListening = async () => {
    setError(null);
    setResult(null);
    setRepairOptions(null);
    try {
      recorderRef.current = await startRecording();
      setStage("listening");
    } catch {
      setError(t("micDenied"));
      setStage("idle");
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
      setStage("idle");
      return;
    }
    const outcome = await transcribe(blob, outLang);
    if (!outcome.ok || !outcome.text) {
      setError(outcome.error ?? t("aiUnavailable"));
      setStage("idle");
      return;
    }
    setTranscript(outcome.text);
    setStage("review");
  };

  const analyze = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setStage("analyzing");
    setError(null);
    respond.mutate(
      { transcript: clean, lang: outLang, knownWords: allConcepts.slice(0, 40).map(c => c.labels.en) },
      {
        onSuccess: data => {
          if (!data) {
            setError(t("aiUnavailable"));
            setStage("review");
            return;
          }
          setResult(data);
          setStage("answers");
          void speakText(data[`simplified_${outLang}` as "simplified_en"]);
        },
        onError: err => {
          setError(err.message || t("aiUnavailable"));
          setStage("review");
        },
      }
    );
  };

  const askRepair = (replyText: string) => {
    if (!lastSpoken || !replyText.trim()) return;
    repair.mutate(
      { sentMessage: lastSpoken, partnerReply: replyText.trim(), lang: outLang },
      {
        onSuccess: data => {
          if (data?.options?.length) setRepairOptions(data.options);
          else setError(t("aiUnavailable"));
        },
        onError: () => setError(t("aiUnavailable")),
      }
    );
  };

  const reset = () => {
    setStage("idle");
    setTranscript("");
    setResult(null);
    setError(null);
    setRepairOptions(null);
    setLastSpoken(null);
    setTyped("");
  };

  return (
    <AppShell title={t("respond")} wide>
      {stage === "idle" ? (
        <div className="grid gap-3">
          <section className="panel flex flex-col items-center gap-4 p-6 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--module-respond)_14%,transparent)] text-[var(--module-respond)]">
              <Ear className="h-10 w-10" aria-hidden="true" />
            </span>
            <h2 className="text-2xl font-extrabold">{t("respondHeading")}</h2>
            <p className="max-w-md text-base text-muted-foreground">{t("respondDesc")}</p>
            <button type="button" data-scan className="btn btn-primary btn-lg w-full max-w-sm" onClick={startListening}>
              <Mic className="h-6 w-6" aria-hidden="true" />
              {t("listenNow")}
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
                analyze(typed);
              }}
              disabled={!typed.trim()}
            >
              <MessageSquareQuote className="h-5 w-5" aria-hidden="true" />
              {t("showAnswers")}
            </button>
          </section>

          {error ? <p className="panel p-3 text-sm text-muted-foreground" role="status">{error}</p> : null}
        </div>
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
              setStage("idle");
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
          />
          <p className="mt-1 text-sm text-muted-foreground">{t("typeQuestion")}</p>
          {error ? <p className="mt-2 text-sm text-destructive" role="alert">{error}</p> : null}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button type="button" data-scan className="btn btn-primary btn-lg" onClick={() => analyze(transcript)} disabled={!transcript.trim()}>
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

      {stage === "answers" && result ? (
        <div className="grid gap-3">
          <section className="panel p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("question")}</p>
            <div className="mt-1 flex items-start justify-between gap-3">
              <p className="text-2xl font-bold leading-snug" lang={outLang}>
                {result[`simplified_${outLang}` as "simplified_en"]}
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
              <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">{t("original")}</summary>
              <p className="mt-1 text-sm" lang="en">{transcript}</p>
            </details>
          </section>

          <section aria-label={t("answers")}>
            <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("answers")}</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {result.options.map((option, index) => (
                <OptionTile
                  key={index}
                  option={option}
                  lang={outLang}
                  onSelect={chosen => {
                    const text = chosen[`text_${outLang}` as "text_en"];
                    setLastSpoken(text);
                    setRepairOptions(null);
                    announce(text);
                  }}
                />
              ))}
            </div>
          </section>

          <section className="grid gap-2 sm:grid-cols-2">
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
              onUse={option => announce(option[`text_${outLang}` as "text_en"])}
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
}: {
  label: string;
  placeholder: string;
  submitLabel: string;
  options: MessageOption[] | null;
  onAsk: (text: string) => void;
  onUse: (option: MessageOption) => void;
  lang: Lang;
}) {
  const [value, setValue] = useState("");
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
      <button type="button" data-scan className="btn mt-2 w-full" onClick={() => onAsk(value)} disabled={!value.trim()}>
        {submitLabel}
      </button>
      {options?.length ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {options.map((option, index) => (
            <OptionTile key={index} option={option} lang={lang} onSelect={onUse} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
