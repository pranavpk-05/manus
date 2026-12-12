import { Globe2, Hand, Phone, Printer, User, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { ASSISTANCE_OPTIONS, INTERACTION_OPTIONS, optionLabel, safePassport } from "../lib/passport";
import { LANG_NAMES } from "../lib/types";
import { useApp } from "../state/AppState";

/**
 * Full-screen, printable communication passport. It shows only the fields the
 * person filled in themselves; there is no diagnosis or medical history field
 * anywhere in the data or the card.
 */
export function PassportCard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, lang, passport } = useApp();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const card = safePassport(passport);
  const interaction = card.interaction.filter(id => INTERACTION_OPTIONS.some(option => option.id === id));
  const assistance = card.assistance.filter(id => ASSISTANCE_OPTIONS.some(option => option.id === id));

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previousFocus.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-background p-3" role="dialog" aria-modal="true" aria-label={t("passport")}>
      <div className="mx-auto max-w-2xl">
        <div className="mb-2 flex items-center justify-between gap-2 print:hidden">
          <h1 className="text-xl font-extrabold">{t("passport")}</h1>
          <div className="flex gap-2">
            <button type="button" data-scan className="btn" onClick={() => window.print()}>
              <Printer className="h-5 w-5" aria-hidden="true" />
              {t("print")}
            </button>
            <button ref={closeRef} type="button" data-scan className="btn" onClick={onClose} aria-label={t("close")}>
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <article className="passport-print rounded-2xl border-4 border-foreground/80 bg-white p-5 text-black shadow-lg">
          <header className="border-b-2 border-black/20 pb-3">
            <p className="text-xs font-bold uppercase tracking-widest text-black/60">{t("passportHeading")}</p>
            <h2 className="mt-1 flex items-center gap-2 text-3xl font-extrabold leading-tight">
              <User className="h-8 w-8 shrink-0" aria-hidden="true" />
              {card.name.trim() || t("passportNoName")}
            </h2>
            <p className="mt-2 flex items-center gap-2 text-xl font-semibold">
              <Globe2 className="h-6 w-6 shrink-0" aria-hidden="true" />
              {t("iSpeak")}: {LANG_NAMES[card.preferredLang]}
              {card.otherLangs.length ? ` · ${t("alsoUnderstand")}: ${card.otherLangs.map(code => LANG_NAMES[code]).join(", ")}` : ""}
            </p>
          </header>

          <section className="mt-4">
            <h3 className="flex items-center gap-2 text-lg font-extrabold">
              <Hand className="h-6 w-6 shrink-0" aria-hidden="true" />
              {t("howToTalk")}
            </h3>
            {interaction.length ? (
              <ul className="mt-2 grid gap-2">
                {interaction.map(id => (
                  <li key={id} className="flex items-start gap-2 text-xl leading-snug">
                    <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full bg-black" aria-hidden="true" />
                    {optionLabel(INTERACTION_OPTIONS, id, lang)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-lg">{t("passportNoInteraction")}</p>
            )}
          </section>

          {assistance.length ? (
            <section className="mt-4">
              <h3 className="text-lg font-extrabold">{t("pleaseHelpMe")}</h3>
              <ul className="mt-2 grid gap-2">
                {assistance.map(id => (
                  <li key={id} className="flex items-start gap-2 text-xl leading-snug">
                    <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full bg-black" aria-hidden="true" />
                    {optionLabel(ASSISTANCE_OPTIONS, id, lang)}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {card.contactName || card.contactPhone ? (
            <section className="mt-4 border-t-2 border-black/20 pt-3">
              <h3 className="flex items-center gap-2 text-lg font-extrabold">
                <Phone className="h-6 w-6 shrink-0" aria-hidden="true" />
                {t("contact")}
              </h3>
              <p className="mt-1 text-xl">
                {card.contactName}
                {card.contactPhone ? ` · ${card.contactPhone}` : ""}
              </p>
            </section>
          ) : null}

          <footer className="mt-4 border-t-2 border-black/20 pt-2 text-sm text-black/70">
            <p>{t("passportPrivacyNote")}</p>
          </footer>
        </article>

        <p className="mt-2 text-center text-xs text-muted-foreground print:hidden">{t("passportFullScreenHint")}</p>
      </div>
    </div>
  );
}
