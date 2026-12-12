import { useEffect } from "react";
import { useApp } from "../state/AppState";

function isTypingTarget(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  return (el as HTMLElement).isContentEditable === true;
}

/**
 * Single-switch scanning. Any element marked with data-scan participates.
 * Space or Enter (or a connected switch that sends those keys) activates the
 * highlighted element; the scan keeps a stable DOM order so positions are
 * predictable.
 *
 * Scope rules: when a dialog is open, only that dialog is scanned, so the
 * highlight can never land on content hidden behind it. While a text field has
 * focus, the scan pauses and Space/Enter type normally.
 */
export function ScanProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useApp();

  useEffect(() => {
    if (!settings.scanEnabled) return;
    let index = 0;
    let timer = 0;

    // A dialog owns the scan while it is open. Otherwise every marked control
    // is in scope, including the header and the always-available QuickBar —
    // previously only <main> was scanned, so Help/Yes/No/Stop were unreachable.
    const scopeRoot = () => document.querySelector<HTMLElement>("[role='dialog'][aria-modal='true']") ?? document.body;

    const collect = () =>
      Array.from(scopeRoot().querySelectorAll<HTMLElement>("[data-scan]:not([disabled]):not([aria-disabled='true'])")).filter(el => {
        if (el.closest("[hidden], [inert], [aria-hidden='true']")) return false;
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) > 0.2;
      });

    const clearHighlight = () => document.querySelectorAll(".scan-focus").forEach(el => el.classList.remove("scan-focus"));

    const tick = () => {
      // Typing must never be interrupted by a moving highlight.
      if (isTypingTarget(document.activeElement)) {
        clearHighlight();
        return;
      }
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
      if (isTypingTarget(event.target as Element)) return;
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
