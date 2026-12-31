"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

type Errors = Record<string, string>;

/** 항목별 이유. 없으면 빈 객체 */
export const fieldErrorsOf = (error: Error | null): Errors => (error instanceof ApiError ? error.fieldErrors : {});

/** 특정 칸과 관계없는 오류 문구. 항목별 이유가 있으면 칸 아래에 표시하므로 제외 */
export const formMessageOf = (error: Error | null) => (error && Object.keys(fieldErrorsOf(error)).length === 0 ? error.message : null);

/** 칸 바로 아래에 표시하는 이유. 칸의 테두리는 aria-invalid로 표시 */
export function FieldError({ id, className, children }: { id?: string; className?: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className={cn("mt-2 flex gap-1.5 text-sm text-destructive", className)}>
      <TriangleAlert className="mt-0.5 size-4 flex-none" aria-hidden />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </p>
  );
}

/** 특정 칸과 관계없는 오류. 폼의 맨 위에 두고, 아래에서 저장해도 보이도록 이동 */
export function FormAlert({ className, children }: { className?: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <div
      ref={scrollOnMount}
      role="alert"
      className={cn("flex gap-2 rounded-xl border border-destructive bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive", className)}
    >
      <TriangleAlert className="mt-0.5 size-4 flex-none" aria-hidden />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </div>
  );
}

const scrollOnMount = (element: HTMLElement | null) => element?.scrollIntoView({ block: "center" });

/**
 * 항목별 오류. 표시할 때 첫 번째 틀린 칸으로 이동하고, 고친 칸의 오류만 제거
 * @param busy 저장하는 동안 칸이 비활성화되는 폼은 끝난 뒤 이동
 */
export function useFieldErrors(busy = false) {
  const formRef = useRef<HTMLFormElement>(null);
  const handled = useRef(0);
  const [errors, setErrors] = useState<Errors>({});
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (busy || handled.current === shown) return;
    handled.current = shown;
    const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "center" });
  }, [busy, shown]);

  /** @return 오류가 하나라도 있으면 true */
  function show(next: Record<string, string | false | undefined>) {
    const found = Object.fromEntries(Object.entries(next).filter((entry): entry is [string, string] => !!entry[1]));
    const invalid = Object.keys(found).length > 0;
    setErrors(found);
    if (invalid) setShown((count) => count + 1);
    return invalid;
  }

  const clear = (fixed: (key: string) => boolean) =>
    setErrors((previous) => (Object.keys(previous).some(fixed) ? Object.fromEntries(Object.entries(previous).filter(([key]) => !fixed(key))) : previous));

  return { formRef, errors, show, clear };
}
