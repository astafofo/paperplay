interface WordmarkProps {
  className?: string;
  compact?: boolean;
}

/** The PaperPlay mark: a folded-paper crane built from the letters' geometry. */
export function Wordmark({ className = '', compact = false }: WordmarkProps) {
  return (
    <span className={`wordmark ${compact ? 'wordmark--compact' : ''} ${className}`.trim()} aria-label="PaperPlay">
      <svg className="wordmark__mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <polygon points="3,27 19,11 29,21 14,36" fill="var(--coral)" stroke="var(--ink)" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="19,11 29,2 34,21 29,21" fill="var(--c-honey)" stroke="var(--ink)" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="29,21 35,17 33,27 27,29" fill="var(--coral)" stroke="var(--ink)" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M19 11 L29 21" fill="none" stroke="var(--ink)" strokeWidth="1.3" opacity=".55" />
        <path d="M14 25.5 L24.5 25.5" fill="none" stroke="var(--ink)" strokeWidth="1" opacity=".3" />
      </svg>
      <span className="wordmark__text">
        Paper<em>Play</em>
      </span>
    </span>
  );
}
