import { Check, Hand, LifeBuoy, X } from "lucide-react";
import { useApp } from "../state/AppState";

const PHRASES = [
  { key: "help", icon: LifeBuoy, en: "Please help me.", ml: "ദയവായി എന്നെ സഹായിക്കൂ.", hi: "कृपया मेरी मदद कीजिए।" },
  { key: "yes", icon: Check, en: "Yes.", ml: "അതെ.", hi: "हाँ।" },
  { key: "no", icon: X, en: "No.", ml: "ഇല്ല.", hi: "नहीं।" },
  { key: "stop", icon: Hand, en: "Please stop.", ml: "ദയവായി നിർത്തുക.", hi: "कृपया रुकिए।" },
] as const;

/**
 * Always-visible communication essentials. These cannot be disabled by any
 * caregiver setting, so refusal and help stay reachable on every screen.
 */
export function QuickBar() {
  const { announce, outLang, t } = useApp();

  return (
    <nav
      aria-label={t("alwaysAvailable")}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto grid max-w-3xl grid-cols-4 gap-2 p-2">
        {PHRASES.map(phrase => {
          const Icon = phrase.icon;
          return (
            <button
              key={phrase.key}
              type="button"
              data-scan
              onClick={() => announce(phrase[outLang])}
              className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border border-border bg-card font-semibold hover:border-primary hover:bg-accent"
              aria-label={phrase[outLang]}
            >
              <Icon className="h-6 w-6" aria-hidden="true" strokeWidth={2} />
              <span className="text-sm leading-none">{t(phrase.key)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
