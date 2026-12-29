"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

type Props = { title: string; onClose: () => void; className?: string; children: React.ReactNode };

/** 화면 위에 여는 창. Esc로 닫기와 초점 가두기는 브라우저의 dialog가 처리 */
export function Dialog({ title, onClose, className, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className={cn(
        "m-auto max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] max-w-110 overflow-y-auto rounded-2xl bg-card p-5 text-sm text-foreground backdrop:bg-black/50 sm:p-6",
        className,
      )}
    >
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </dialog>
  );
}
