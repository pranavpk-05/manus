import { X, Volume2, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef } from "react";
import { useApp } from "../state/AppState";

const FOCUSABLE = "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

/** Large, calm, full-screen confirmation of what will be said. */
export function MessageOverlay() {
  const { overlayText, closeOverlay, speakText, stopSpeech, speaking, outLang, t } = useApp();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  // Keep the latest close handler without re-running the focus effect when the
  // provider re-renders: re-running used to overwrite the saved trigger with
  // the dialog's own Close button, so focus fell back to <body>.
  const closeOverlayRef = useRef(closeOverlay);
  closeOverlayRef.current = closeOverlay;

  useEffect(() => {
    if (!overlayText) return;
    const active = document.activeElement;
    previousFocus.current =
      active instanceof HTMLElement && active !== document.body && !dialogRef.current?.contains(active) ? active : null;
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeOverlayRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      // Keep focus inside the dialog while it is open.
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => !el.hasAttribute("disabled"));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      // Return the person to where they were before the message opened.
      const target = previousFocus.current;
      previousFocus.current = null;
      if (target && document.contains(target) && !dialogRef.current?.contains(target)) {
        target.focus();
        return;
      }
      // The trigger may have unmounted (for example the preview's Say it button).
      // Fall back to the first control in the page so keyboard focus never lands on <body>.
      const main = document.querySelector<HTMLElement>("main");
      const fallback = main?.querySelector<HTMLElement>(FOCUSABLE);
      if (fallback) {
        fallback.focus();
      } else if (main) {
        main.setAttribute("tabindex", "-1");
        main.focus();
      }
    };
  }, [overlayText]);

  if (!overlayText) return null;

  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={t("message")} className="fixed inset-0 z-50 flex flex-col bg-background">
      <div className="flex items-center justify-between p-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{t("message")}</p>
        <button ref={closeRef} type="button" data-scan className="btn" onClick={closeOverlay} aria-label={t("close")}>
          <X className="h-5 w-5" aria-hidden="true" />
          <span>{t("close")}</span>
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center px-6">
        <p aria-live="assertive" lang={outLang} className="max-w-4xl text-center font-semibold leading-tight" style={{ fontSize: "clamp(2rem, 7vw, 4.6rem)" }}>
          {overlayText}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
        <button type="button" data-scan className="btn btn-primary btn-lg" onClick={() => speakText(overlayText)} aria-label={t("repeat")}>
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
