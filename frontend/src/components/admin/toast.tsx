"use client";

import { createContext, useContext, useEffect, useState } from "react";

/** 이름이 길면 이름만 줄여서 표시 */
type Toast = { name: string; message: string };

const DURATION = 5000;
const ToastContext = createContext<(toast: Toast) => void>(() => {});

export const useToast = () => useContext(ToastContext);

/** 다른 화면으로 이동한 뒤에도 잠시 보이는 완료 안내 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), DURATION);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={setToast}>
      {children}
      {/* 화면 낭독기가 새 안내를 읽도록 빈 영역을 미리 표시 */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-6 z-20 flex justify-center">
        {toast && (
          <p className="flex max-w-full rounded-xl bg-primary px-5 py-3 text-[15px] font-medium text-primary-foreground shadow-lg sm:max-w-140">
            <span className="min-w-0 truncate">&apos;{toast.name}</span>
            <span className="flex-none whitespace-pre">&apos; {toast.message}</span>
          </p>
        )}
      </div>
    </ToastContext>
  );
}
