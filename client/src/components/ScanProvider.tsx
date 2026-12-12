import { useEffect } from "react";
import { useApp } from "../state/AppState";

/**
 * Single-switch scanning. Any element marked with data-scan participates.
 * Space or Enter (or a connected switch that sends those keys) activates the
 * highlighted element; the scan keeps a stable DOM order so positions are
 * predictable.
 */
export function ScanProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useApp();

  useEffect(() => {
    if (!settings.scanEnabled) return;
    let index = 0;
    let timer = 0;

    const collect = () =>
      Array.from(document.querySelectorAll<HTMLElement>("[data-scan]:not([disabled])")).filter(el => {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
      });

    const clearHighlight = () => document.querySelectorAll(".scan-focus").forEach(el => el.classList.remove("scan-focus"));

    const tick = () => {
      const items = collect();
      if (!items.length) return;
      if (index >= items.length) index = 0;
      clearHighlight();
      const current = items[index];
      current.classList.add("scan-focus");
      current.scrollIntoView({ block: "nearest", inline: "nearest" });
      index = (index + 1) % items.length;
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Enter") return;
      const target = document.querySelector<HTMLElement>(".scan-focus");
      if (!target) return;
      if (document.activeElement === target) return;
      event.preventDefault();
      target.click();
      index = 0;
      window.setTimeout(tick, 120);
    };

    tick();
    timer = window.setInterval(tick, Math.max(500, settings.scanSpeedMs));
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("keydown", onKey);
      clearHighlight();
    };
  }, [settings.scanEnabled, settings.scanSpeedMs]);

  return <>{children}</>;
}
