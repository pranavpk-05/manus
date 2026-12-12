import { ArrowLeft, ArrowRight, Check, RotateCcw, Volume2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "./AppShell";
import { ConceptIcon } from "./ConceptIcon";
import { buildRehearsal, orderRehearsalOptions } from "../lib/rehearsal";
import type { RehearsalOption, SituationPack } from "../lib/types";
import { useApp } from "../state/AppState";

/**
 * Branching rehearsal for one approved situation pack. The partner's lines are
 * practice examples; the person's phrases are spoken only after they choose
 * them, and there is no score. After each turn the person says whether the
 * phrase was what they meant; that preference is stored and offered first next
 * time.
 */
export function RehearsalPlayer({ pack, onExit }: { pack: SituationPack; onExit: () => void }) {
  const { t, lang, outLang, settings, speakText, rehearsalPrefs, recordRehearsalChoice } = useApp();
  const steps = useMemo(() => buildRehearsal(pack), [pack]);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<RehearsalOption | null>(null);
  const [finished, setFinished] = useState(false);
  const [turns, setTurns] = useState(0);
  const [confirmations, setConfirmations] = useState(0);

  const step = steps[index];

  const preferredId = rehearsalPrefs.find(pref => pref.id === `${pack.id}:${index}`)?.optionId;
  const options = useMemo(() => (step ? orderRehearsalOptions(step.options, preferredId) : []), [step, preferredId]);

  useEffect(() => {
    setChosen(null);
    if (!settings.audioGuidance || !step) return;
    const timer = window.setTimeout(() => void speakText(step.partner[outLang]), 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, settings.audioGuidance]);

  const choose = (option: RehearsalOption) => {
    setChosen(option);
    setTurns(count => count + 1);
    void speakText(option.phrase[outLang]);
    void recordRehearsalChoice(pack.id, index, option.id);
  };

  const continueOn = (confirmed: boolean) => {
    if (confirmed) setConfirmations(count => count + 1);
    if (index >= steps.length - 1) {
      setFinished(true);
      return;
    }
    setIndex(i => i + 1);
  };

  if (finished) {
    return (
      <AppShell title={pack.title} wide>
        <section className="panel p-6 text-center">
          <span className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--module-learn)_14%,transparent)] text-[var(--module-learn)]">
            <Check className="h-8 w-8" aria-hidden="true" />
          </span>
          <h2 className="text-2xl font-extrabold">{t("rehearsalFinished")}</h2>
          <p className="mt-2 text-base text-muted-foreground">
            {turns} {t("turnsPractised")} · {confirmations} {t("feltRightCount")}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{t("rehearsalHelp")}</p>
          <div className="mt-4 grid gap-2">
            <button
              type="button"
              data-scan
              className="btn btn-primary btn-lg"
              onClick={() => {
                setIndex(0);
                setTurns(0);
                setConfirmations(0);
                setChosen(null);
                setFinished(false);
              }}
            >
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              {t("startAgain")}
            </button>
            <button type="button" data-scan className="btn btn-ghost" onClick={onExit}>
              {t("done")}
            </button>
          </div>
        </section>
      </AppShell>
    );
  }

  if (!step) {
    return (
      <AppShell title={pack.title} wide>
        <p className="panel p-4 text-center text-sm text-muted-foreground">{t("noRehearsal")}</p>
        <button type="button" data-scan className="btn btn-lg mt-2 w-full" onClick={onExit}>
          {t("back")}
        </button>
      </AppShell>
    );
  }

  return (
    <AppShell title={pack.title} wide>
      <div className="mb-3 flex items-center gap-2">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {steps.map((item, i) => (
            <span key={item.id} className={`h-1.5 flex-1 rounded-full ${i <= index ? "bg-[var(--module-learn)]" : "bg-border"}`} />
          ))}
        </div>
        <span className="text-xs font-semibold text-muted-foreground" aria-live="polite">
          {index + 1} / {steps.length}
        </span>
      </div>

      <section className="panel mb-3 p-4" aria-label={t("practicePartner")}>
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("practicePartner")}</p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <p className="text-2xl font-extrabold leading-snug" lang={lang}>
            {step.partner[lang]}
          </p>
          <button
            type="button"
            data-scan
            className="btn shrink-0"
            aria-label={t("repeat")}
            onClick={() => void speakText(step.partner[outLang])}
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {chosen ? (
        <div className="grid gap-3">
          <section className="panel border-2 border-[var(--module-learn)] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("youChose")}</p>
            <p className="mt-1 text-xl font-bold" lang={lang}>
              {chosen.label[lang]}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("willSay")}: <span className="font-semibold text-foreground" lang={outLang}>{chosen.phrase[outLang]}</span>
            </p>
          </section>

          <section className="panel p-4" aria-label={t("practicePartner")}>
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("practicePartner")}</p>
            <p className="mt-1 text-lg font-semibold leading-snug" lang={lang}>
              {chosen.reply[lang]}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">{t("practiceRepliesNote")}</p>
          </section>

          <section className="panel p-4">
            <p className="text-sm font-semibold">{t("didThatFeelRight")}</p>
            <div className="mt-2 grid gap-2">
              <button type="button" data-scan className="btn btn-primary btn-lg" onClick={() => continueOn(true)}>
                <Check className="h-5 w-5" aria-hidden="true" />
                {t("feltRight")}
              </button>
              <button type="button" data-scan className="btn btn-lg" onClick={() => continueOn(false)}>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
                {t("itWasClose")}
              </button>
              <button type="button" data-scan className="btn btn-lg" onClick={() => setChosen(null)}>
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                {t("tryAnotherWay")}
              </button>
            </div>
          </section>
        </div>
      ) : (
        <section aria-label={t("chooseWhatToSay")}>
          <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("chooseWhatToSay")}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map(option => (
              <button
                key={option.id}
                type="button"
                data-scan
                onClick={() => choose(option)}
                className={`tile items-start text-left ${preferredId === option.id ? "border-primary" : ""}`}
                style={{ minHeight: "calc(var(--tile-min) + 12px)", alignItems: "flex-start" }}
                aria-label={`${option.label[lang]} — ${t("willSay")}: ${option.phrase[outLang]}`}
              >
                <ConceptIcon icon={option.icon} className="h-9 w-9 shrink-0" />
                <span className="text-[1.02rem] font-semibold leading-snug" lang={lang}>
                  {option.label[lang]}
                </span>
                {preferredId === option.id ? <span className="text-xs font-bold text-primary">{t("yourUsualChoice")}</span> : null}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button type="button" data-scan className="btn btn-lg" onClick={() => setIndex(i => Math.max(0, i - 1))} disabled={index === 0}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          {t("prev")}
        </button>
        <button type="button" data-scan className="btn btn-ghost" onClick={onExit}>
          {t("conversationEnd")}
        </button>
      </div>
    </AppShell>
  );
}
