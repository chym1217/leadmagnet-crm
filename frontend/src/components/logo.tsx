export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden>
      <rect width="28" height="28" rx="9" fill={inverted ? "#fff" : "#17191d"} />
      <path d="M8 7v7a6 6 0 0 0 12 0V7h-4v7a2 2 0 0 1-4 0V7z" fill={inverted ? "#17191d" : "#fff"} />
      <path d="M8 7h4v3H8zM16 7h4v3h-4z" fill="#ff4d4d" />
    </svg>
  );
}
