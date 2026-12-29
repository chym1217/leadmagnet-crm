export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 text-sm font-medium tracking-normal whitespace-nowrap ${active ? "" : "text-muted-foreground"}`}
    >
      <i className={`size-2 rounded-full ring-3 ${active ? "bg-success ring-success/20" : "bg-muted-foreground/60 ring-accent"}`} aria-hidden />
      {active ? "사용" : "사용 안 함"}
    </span>
  );
}
