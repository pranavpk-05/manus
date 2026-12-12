import { ArrowLeft, House, Languages, Settings2, WifiOff } from "lucide-react";
import { useLocation } from "wouter";
import { useApp } from "../state/AppState";
import { LANG_NAMES, LANGS } from "../lib/types";
import { MessageOverlay } from "./MessageOverlay";
import { QuickBar } from "./QuickBar";

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  showBack?: boolean;
  showQuickBar?: boolean;
  wide?: boolean;
}

export function AppShell({ children, title, showBack = true, showQuickBar = true, wide = false }: AppShellProps) {
  const { t, lang, updateSettings, online } = useApp();
  const [location, navigate] = useLocation();

  const cycleLanguage = () => {
    const next = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
    updateSettings({ interfaceLang: next, outputLang: next });
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className={`mx-auto flex items-center gap-1 px-2 py-2 sm:gap-2 sm:px-3 ${wide ? "max-w-5xl" : "max-w-3xl"}`}>
          {showBack && location !== "/" ? (
            <button type="button" data-scan className="btn btn-ghost min-h-11 min-w-11 px-2 sm:min-h-14 sm:min-w-0 sm:px-4" onClick={() => window.history.back()} aria-label={t("back")}>
              <ArrowLeft className="h-6 w-6" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            data-scan
            className="btn btn-ghost min-h-11 min-w-11 px-2 sm:min-h-14 sm:min-w-0 sm:px-4"
            onClick={() => navigate("/")}
            aria-label={t("home")}
            aria-current={location === "/" ? "page" : undefined}
          >
            <House className="h-6 w-6" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-bold tracking-tight">{title ?? "EXPRESS"}</p>
          </div>
          {!online ? (
            <span className="flex items-center gap-1 rounded-full border border-border px-2 py-1 text-xs font-semibold text-muted-foreground">
              <WifiOff className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t("offline")}</span>
            </span>
          ) : null}
          <button
            type="button"
            data-scan
            className="btn min-h-11 min-w-11 px-2 sm:min-h-14 sm:min-w-0 sm:px-4"
            onClick={cycleLanguage}
            aria-label={`${t("language")}: ${LANG_NAMES[lang]}`}
          >
            <Languages className="h-5 w-5" aria-hidden="true" />
            {/* On phones the language name is dropped so the page title stays readable;
                the button keeps its accessible name. */}
            <span className="hidden text-sm sm:inline">{LANG_NAMES[lang]}</span>
          </button>
          <button
            type="button"
            data-scan
            className="btn btn-ghost min-h-11 min-w-11 px-2 sm:min-h-14 sm:min-w-0 sm:px-4"
            onClick={() => navigate("/settings")}
            aria-label={t("settings")}
          >
            <Settings2 className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main id="main" className={`mx-auto w-full flex-1 px-3 pb-40 pt-3 ${wide ? "max-w-5xl" : "max-w-3xl"}`}>
        {children}
      </main>

      {showQuickBar ? <QuickBar /> : null}
      <MessageOverlay />
    </div>
  );
}
