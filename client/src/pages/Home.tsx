import { BookOpen, Camera, Ear, MessageCircle } from "lucide-react";
import { useLocation } from "wouter";
import { BrandMark } from "../components/BrandMark";
import { AppShell } from "../components/AppShell";
import { useApp } from "../state/AppState";

const MODULES = [
  {
    path: "/speak",
    key: "speak",
    descKey: "speakDesc",
    icon: MessageCircle,
    color: "var(--module-speak)",
  },
  {
    path: "/show",
    key: "show",
    descKey: "showDesc",
    icon: Camera,
    color: "var(--module-show)",
  },
  {
    path: "/respond",
    key: "respond",
    descKey: "respondDesc",
    icon: Ear,
    color: "var(--module-respond)",
  },
  {
    path: "/learn",
    key: "learn",
    descKey: "learnDesc",
    icon: BookOpen,
    color: "var(--module-learn)",
  },
];

export default function Home() {
  const { t, lessons } = useApp();
  const [, navigate] = useLocation();
  const latest = lessons[0];

  return (
    <AppShell showBack={false} wide>
      <section className="mb-6 mt-2 flex items-center gap-3">
        <BrandMark className="h-12 w-12" />
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">EXPRESS</h1>
          <p className="text-sm font-medium text-muted-foreground">{t("tagline")}</p>
        </div>
      </section>

      <section className="mb-5" aria-label={t("identityHeadline")}>
        <h2 className="max-w-[18ch] text-[1.7rem] font-extrabold leading-tight tracking-tight">{t("identityHeadline")}</h2>
        <p className="mt-2 max-w-[46ch] text-base font-medium leading-snug text-muted-foreground">{t("identitySub")}</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { key: "capExpress", desc: "capExpressDesc", path: "/speak" },
            { key: "capUnderstand", desc: "capUnderstandDesc", path: "/respond" },
            { key: "capGrow", desc: "capGrowDesc", path: "/learn" },
          ].map(item => (
            <button
              key={item.key}
              type="button"
              data-scan
              onClick={() => navigate(item.path)}
              className="rounded-xl border border-border bg-card p-2.5 text-left hover:border-primary"
            >
              <span className="block text-sm font-extrabold">{t(item.key)}</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{t(item.desc)}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="list">
        {MODULES.map(module => {
          const Icon = module.icon;
          const label = t(module.key);
          return (
            <button
              key={module.path}
              type="button"
              role="listitem"
              data-scan
              onClick={() => navigate(module.path)}
              onFocus={() => undefined}
              className="module-card"
              style={{ color: module.color }}
              aria-label={`${label}. ${t(module.descKey)}`}
            >
              <span
                className="flex h-14 w-14 items-center justify-center rounded-2xl"
                style={{ background: `color-mix(in oklab, ${module.color} 16%, white)` }}
              >
                <Icon className="h-8 w-8" strokeWidth={2} aria-hidden="true" style={{ color: module.color }} />
              </span>
              <span className="flex w-full items-end justify-between gap-2">
                <span className="flex flex-col gap-1">
                  <span className="text-2xl font-extrabold tracking-tight text-foreground">{label}</span>
                  <span className="text-base font-medium leading-snug text-muted-foreground">{t(module.descKey)}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {latest ? (
        <button
          type="button"
          data-scan
          onClick={() => navigate("/learn")}
          className="panel mt-4 flex w-full items-center justify-between gap-3 p-4 text-left hover:border-primary"
        >
          <span className="flex items-center gap-3">
            <BookOpen className="h-6 w-6 text-[var(--module-learn)]" aria-hidden="true" />
            <span>
              <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("savedLessons")}</span>
              <span className="block text-base font-semibold">{latest.title}</span>
            </span>
          </span>
          <span className="text-sm font-semibold text-primary">{t("review")}</span>
        </button>
      ) : null}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("homeFooter")}
      </p>
    </AppShell>
  );
}
