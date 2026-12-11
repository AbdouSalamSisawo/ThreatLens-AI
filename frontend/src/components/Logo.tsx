/* ThreatLens AI mark: a lens examining a path separator - the product reads a
   link's structure, it never visits it. Flat, two colours, legible at 16 px. */

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="ThreatLens AI">
      <rect width="32" height="32" rx="8" fill="#2B2FA0" />
      <circle cx="14" cy="14" r="7.25" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
      <path d="M19.4 19.4 25 25" stroke="#FFFFFF" strokeWidth="2.75" strokeLinecap="round" />
      <path d="M15.6 10.4 12.4 17.6" stroke="#E0E3FF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={compact ? 28 : 32} />
      <span className="leading-tight">
        <span className="block text-[1.0625rem] font-bold tracking-[-0.01em] text-text">ThreatLens AI</span>
        {!compact && <span className="block text-[0.8125rem] text-text-faint">Explainable phishing-link checks</span>}
      </span>
    </span>
  );
}
