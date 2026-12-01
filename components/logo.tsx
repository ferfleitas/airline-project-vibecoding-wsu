/** Neutral product mark (same artwork as app/icon.svg). */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="Ops Console">
      <rect width="32" height="32" rx="8" fill="#304CB2" />
      <path d="M9 10l6 6-6 6M17 23h7" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
