import { X, Volume2, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef } from "react";
import { useApp } from "../state/AppState";

/** Large, calm, full-screen confirmation of what will be said. */
export function MessageOverlay() {
  const { overlayText, closeOverlay, speakText, stopSpeech, speaking, outLang, t } = useApp();
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!overlayText) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeOverlay();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlayText, closeOverlay]);

  if (!overlayText) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("message")}
      className="fixed inset-0 z-50 flex flex-col bg-background"
    >
      <div className="flex items-center justify-between p-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{t("message")}</p>
        <button ref={closeRef} type="button" data-scan className="btn" onClick={closeOverlay} aria-label={t("close")}>
          <X className="h-5 w-5" aria-hidden="true" />
          <span>{t("close")}</span>
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center px-6">
        <p
          aria-live="assertive"
          lang={outLang}
          className="max-w-4xl text-center font-semibold leading-tight"
          style={{ fontSize: "clamp(2rem, 7vw, 4.6rem)" }}
        >
          {overlayText}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
        <button
          type="button"
          data-scan
          className="btn btn-primary btn-lg"
          onClick={() => speakText(overlayText)}
          aria-label={t("repeat")}
        >
          <RotateCcw className="h-6 w-6" aria-hidden="true" />
          {t("repeat")}
        </button>
        {speaking ? (
          <button type="button" data-scan className="btn btn-lg" onClick={stopSpeech}>
            <Square className="h-6 w-6" aria-hidden="true" />
            {t("stop")}
          </button>
        ) : (
          <button type="button" data-scan className="btn btn-lg" onClick={() => speakText(overlayText)}>
            <Volume2 className="h-6 w-6" aria-hidden="true" />
            {t("sayIt")}
          </button>
        )}
        <button type="button" data-scan className="btn btn-lg col-span-2 sm:col-span-1" onClick={closeOverlay}>
          <X className="h-6 w-6" aria-hidden="true" />
          {t("close")}
        </button>
      </div>
    </div>
  );
}
