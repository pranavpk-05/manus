/** EXPRESS mark: a speech bubble whose opening forms an arrow — words moving outward. */
export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} role="img" aria-label="EXPRESS">
      <rect x="1.5" y="1.5" width="37" height="37" rx="11" fill="var(--primary)" />
      <path d="M11 13h18v13H20l-6 5v-5h-3z" fill="none" stroke="var(--primary-foreground)" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M16 19.5h8m-4-3.2 3.2 3.2-3.2 3.2" fill="none" stroke="var(--primary-foreground)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
