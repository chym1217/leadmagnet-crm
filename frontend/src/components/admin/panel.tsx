import { cn } from "@/lib/utils";

export function Panel({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-2xl bg-card p-4 sm:p-5", className)} {...props} />;
}

/** 비어 있음, 오류처럼 표나 내용 대신 표시하는 안내 */
export function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-4 py-14 text-center text-muted-foreground">
      <p className="mb-1 text-base font-bold text-foreground wrap-anywhere">{title}</p>
      {children}
    </div>
  );
}
