"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

/** 목록의 검색 조건. 상세 화면에서 돌아와도 유지되도록 주소에 저장 */
export function useListState(defaultSize: number) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const number = (key: string, fallback: number) => {
    const value = Number(params.get(key));
    return Number.isInteger(value) && value > 0 ? value : fallback;
  };

  // 주소는 조금 늦게 바뀌므로, 바뀌기 전에 다시 조건을 고르면 마지막 조건에 이어서 변경
  const pending = useRef<string>(undefined);
  useEffect(() => {
    pending.current = undefined;
  }, [params]);

  function update(changes: Record<string, string | number>) {
    // 입력이 끝난 뒤 실행될 수 있어 지금 주소를 기준으로 변경
    const next = new URLSearchParams(pending.current ?? window.location.search);
    if (!("page" in changes)) next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value === "" || (key === "page" && value === 1)) next.delete(key);
      else next.set(key, String(value));
    }
    pending.current = next.toString();
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  }

  return {
    q: params.get("q") ?? "",
    status: params.get("status") ?? "",
    page: number("page", 1),
    size: number("size", defaultSize),
    update,
    reset: () => {
      pending.current = "";
      router.replace(pathname, { scroll: false });
    },
  };
}

export function SearchBox({ value, placeholder, onSearch }: { value: string; placeholder: string; onSearch: (q: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // 조건 지우기나 뒤로 가기로 주소가 바뀌면 입력칸도 맞춤
  useEffect(() => {
    if (ref.current && ref.current.value.trim() !== value) ref.current.value = value;
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <label className="relative block w-full sm:w-70">
      <span className="sr-only">검색</span>
      <Search className="pointer-events-none absolute top-3 left-3.5 size-4.5 sm:top-2.5 text-muted-foreground" aria-hidden />
      <input
        ref={ref}
        type="search"
        defaultValue={value}
        placeholder={placeholder}
        maxLength={100}
        autoComplete="off"
        onChange={(event) => {
          const q = event.target.value.trim();
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            timer.current = undefined;
            onSearch(q);
          }, 300);
        }}
        // 입력 직후 목록을 누르면 늦게 실행된 검색이 화면 이동을 취소하므로, 칸을 벗어날 때 바로 검색
        onBlur={(event) => {
          if (timer.current === undefined) return;
          clearTimeout(timer.current);
          timer.current = undefined;
          onSearch(event.target.value.trim());
        }}
        className="h-11 w-full rounded-xl border border-transparent bg-card pr-3.5 pl-10 text-base outline-none placeholder:text-muted-foreground hover:border-input focus-visible:border-ring sm:h-9.5 md:text-sm"
      />
    </label>
  );
}

type FilterProps = { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void };

export function Filter({ label, value, options, onChange }: FilterProps) {
  return (
    <div role="group" aria-label={label} className="flex gap-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-11 cursor-pointer rounded-xl px-3.5 font-medium sm:h-9.5 whitespace-nowrap text-muted-foreground hover:text-foreground aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-foreground"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

type PagerProps = {
  page: number;
  size: number;
  total: number;
  sizes: number[];
  unit: string;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
};

export function Pager({ page, size, total, sizes, unit, onPage, onSize }: PagerProps) {
  const last = Math.max(1, Math.ceil(total / size));
  const first = Math.max(1, Math.min(page - 2, last - 4));
  const pages = Array.from({ length: Math.min(5, last) }, (_, i) => first + i);
  const from = (page - 1) * size + 1;
  const button =
    "grid size-11 cursor-pointer sm:size-9.5 place-items-center rounded-xl font-medium text-muted-foreground hover:bg-card disabled:cursor-default disabled:opacity-40 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground";

  return (
    <div className="mt-3 flex flex-col items-center justify-between gap-3 px-1 text-[13px] text-muted-foreground sm:flex-row">
      <div className="flex items-center gap-3">
        <span role="status">{from <= total && `${total.toLocaleString()}${unit} 중 ${from}~${Math.min(page * size, total)}`}</span>
        <select
          value={size}
          onChange={(event) => onSize(Number(event.target.value))}
          aria-label="한 번에 보는 개수"
          className="h-11 cursor-pointer rounded-xl bg-transparent sm:h-9.5 px-2 hover:text-foreground"
        >
          {sizes.map((value) => (
            <option key={value} value={value}>
              {value}
              {unit}씩
            </option>
          ))}
        </select>
      </div>
      {last > 1 && (
        <nav aria-label="페이지 이동" className="flex gap-0.5">
          <button type="button" className={button} disabled={page <= 1} aria-label="이전 페이지" onClick={() => onPage(page - 1)}>
            <ChevronLeft className="size-4.5" aria-hidden />
          </button>
          {pages.map((value) => (
            <button
              key={value}
              type="button"
              className={button}
              aria-label={`${value}페이지`}
              aria-current={value === page ? "page" : undefined}
              onClick={() => onPage(value)}
            >
              {value}
            </button>
          ))}
          <button type="button" className={button} disabled={page >= last} aria-label="다음 페이지" onClick={() => onPage(page + 1)}>
            <ChevronRight className="size-4.5" aria-hidden />
          </button>
        </nav>
      )}
    </div>
  );
}
