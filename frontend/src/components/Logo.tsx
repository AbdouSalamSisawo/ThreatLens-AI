/* ThreatLens AI mark, from the original prototype: a shield with a lens
   inside it - the product inspects a link's structure, it never visits it.
   Lime shield, white lens; legible at 20 px. */

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="ThreatLens AI">
      <path
        d="M32 7 L51 14.5 V30 C51 43.5 43 52.5 32 57 C21 52.5 13 43.5 13 30 V14.5 Z"
        fill="rgb(211 237 5 / 0.08)"
        stroke="#D3ED05"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="31" cy="29" r="9" fill="none" stroke="#FFFFFF" strokeWidth="3" />
      <line x1="37.5" y1="35.5" x2="44" y2="42" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="31" cy="29" r="3" fill="#D3ED05" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={compact ? 30 : 34} />
      <span className="leading-tight">
        <span className="block whitespace-nowrap font-display text-[1.125rem] font-semibold tracking-[-0.03em] text-text">
          ThreatLens <span className="text-accent">AI</span>
        </span>
        {!compact && <span className="block text-[0.8125rem] text-text-faint">Explainable phishing-link checks</span>}
      </span>
    </span>
  );
}
