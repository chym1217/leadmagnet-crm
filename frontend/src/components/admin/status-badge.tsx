const DOTS = {
  on: "bg-success ring-success/20",
  ready: "bg-warning ring-warning/20",
  off: "bg-muted-foreground/60 ring-accent",
};

/** 색을 구분하지 못해도 알 수 있도록 점과 글자를 함께 표시 */
export function StatusBadge({ tone, children }: { tone: keyof typeof DOTS; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-2 text-sm font-medium tracking-normal whitespace-nowrap ${tone === "off" ? "text-muted-foreground" : ""}`}
    >
      <i className={`size-2 rounded-full ring-3 ${DOTS[tone]}`} aria-hidden />
      {children}
    </span>
  );
}
