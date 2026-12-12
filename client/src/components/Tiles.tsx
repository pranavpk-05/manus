import type { Concept, Lang, MessageOption } from "../lib/types";
import { ConceptIcon } from "./ConceptIcon";
import { optionText } from "../lib/sentence";

export function ConceptTile({
  concept,
  lang,
  selected,
  showLabels = true,
  onSelect,
}: {
  concept: Concept;
  lang: Lang;
  selected?: boolean;
  showLabels?: boolean;
  onSelect: (concept: Concept) => void;
}) {
  return (
    <button
      type="button"
      data-scan
      onClick={() => onSelect(concept)}
      className={`tile ${selected ? "tile-selected" : ""}`}
      aria-pressed={selected}
      aria-label={concept.labels[lang]}
    >
      <ConceptIcon concept={concept} className="tile-icon" />
      {showLabels ? <span className="tile-label">{concept.labels[lang]}</span> : null}
    </button>
  );
}

export function OptionTile({
  option,
  lang,
  onSelect,
  emphasise,
}: {
  option: MessageOption;
  lang: Lang;
  onSelect: (option: MessageOption) => void;
  emphasise?: boolean;
}) {
  const text = optionText(option, lang);
  return (
    <button
      type="button"
      data-scan
      onClick={() => onSelect(option)}
      className={`tile items-start text-left ${emphasise ? "border-primary" : ""}`}
      style={{ minHeight: "calc(var(--tile-min) + 12px)", alignItems: "flex-start" }}
      aria-label={text}
    >
      <ConceptIcon icon={option.icon} className="h-9 w-9 shrink-0" />
      <span className="text-[1.02rem] font-semibold leading-snug" lang={lang}>
        {text}
      </span>
    </button>
  );
}

export function BigAction({
  label,
  icon: Icon,
  onClick,
  variant = "default",
  disabled,
  hint,
}: {
  label: string;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  onClick: () => void;
  variant?: "default" | "primary";
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <button
      type="button"
      data-scan
      disabled={disabled}
      onClick={onClick}
      className={`btn btn-lg w-full ${variant === "primary" ? "btn-primary" : ""} disabled:opacity-50`}
    >
      {Icon ? <Icon className="h-6 w-6" aria-hidden="true" /> : null}
      <span>{label}</span>
      {hint ? <span className="sr-only">{hint}</span> : null}
    </button>
  );
}
