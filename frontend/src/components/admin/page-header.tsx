import { ChevronLeft } from "lucide-react";
import Link from "next/link";

type Props = {
  title: React.ReactNode;
  back?: { href: string; label: string };
  /** 제목 아래의 짧은 정보 */
  description?: React.ReactNode;
  /** 제목 오른쪽의 버튼 */
  children?: React.ReactNode;
};

export function PageHeader({ title, back, description, children }: Props) {
  return (
    <div className="mb-5">
      {back && (
        <Link
          href={back.href}
          className="-mt-3 -ml-1 inline-flex h-10 items-center gap-1 text-[13px] font-medium text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight wrap-anywhere">{title}</h1>
          {description && (
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted-foreground">{description}</p>
          )}
        </div>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}
