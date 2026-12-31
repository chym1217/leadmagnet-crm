"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { Notice } from "./panel";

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
    /** 주소에 있는 값 그대로. 쓰는 쪽에서 검사 */
    text: (key: string) => params.get(key) ?? "",
    /** 화면마다 다른 조건. 허용한 값이 아니면 전체 */
    pick: (key: string, options: { value: string }[]) => options.find(({ value }) => value === params.get(key))?.value ?? "",
    /** 여러 개를 고르는 조건. 주소에 쉼표로 이어서 저장 */
    pickAll: <T extends string>(key: string, options: { value: T }[]) => {
      const values = params.get(key)?.split(",") ?? [];
      return options.map(({ value }) => value).filter((value) => values.includes(value));
    },
    toggle: (key: string, value: string) => {
      const values = new URLSearchParams(pending.current ?? window.location.search).get(key)?.split(",") ?? [];
      update({ [key]: (values.includes(value) ? values.filter((other) => other !== value) : [...values, value]).join(",") });
    },
    page: number("page", 1),
    size: number("size", defaultSize),
    update,
    reset: () => {
      pending.current = "";
      router.replace(pathname, { scroll: false });
    },
  };
}

type SearchBoxProps = { value: string; placeholder: string; onSearch: (q: string) => void; className?: string };

export function SearchBox({ value, placeholder, onSearch, className }: SearchBoxProps) {
  const ref = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // 조건 지우기나 뒤로 가기로 주소가 바뀌면 입력칸도 맞춤
  useEffect(() => {
    if (ref.current && ref.current.value.trim() !== value) ref.current.value = value;
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <label className={cn("relative block w-full sm:w-70", className)}>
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

/** value가 배열이면 여러 개를 고르는 조건 */
type FilterProps = { label: string; value: string | string[]; options: { value: string; label: React.ReactNode }[]; onChange: (value: string) => void };

export function Filter({ label, value, options, onChange }: FilterProps) {
  return (
    <div role="group" aria-label={label} className="flex gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={Array.isArray(value) ? value.includes(option.value) : option.value === value}
          onClick={() => onChange(option.value)}
          className="flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-input bg-card px-3 font-medium whitespace-nowrap outline-none hover:border-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:h-9.5"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

type SelectProps = { label: string; all: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void };

/** 목록 조건 하나를 고르는 드롭다운 */
export function Select({ label, all, value, options, onChange }: SelectProps) {
  return (
    <NativeSelect
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="flex-none sm:w-36 [&_select]:border-transparent [&_select]:hover:border-input sm:[&_select]:h-9.5"
    >
      <option value="">{all}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  );
}

type ListPanelProps = {
  query: { data?: { items: unknown[] }; error: Error | null; isError: boolean; isFetching: boolean; refetch: () => unknown };
  /** 안내 문구에 쓰는 이름. 예: 캠페인 */
  what: string;
  /** 검색어나 조건이 있는지 여부 */
  filtered: boolean;
  onReset: () => void;
  empty: { title: string; text: string; action?: React.ReactNode };
  children: React.ReactNode;
};

/** 한글 마지막 글자의 받침 여부. 조사 선택에 사용 */
const hasFinalConsonant = (word: string) => (word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0;

/** 목록의 불러오는 중, 오류, 결과 없음 안내. 내용이 있으면 children 표시 */
export function ListPanel({ query, what, filtered, onReset, empty, children }: ListPanelProps) {
  return (
    <div className="rounded-2xl bg-card px-2 pt-1 pb-2" aria-busy={query.isFetching}>
      {query.isError ? (
        <Notice title={`${what} 목록을 불러오지 못했습니다`}>
          <p>{query.error?.message}</p>
          <Button variant="secondary" className="mt-5" onClick={() => query.refetch()}>
            다시 시도
          </Button>
        </Notice>
      ) : !query.data ? (
        <p className="py-14 text-center text-muted-foreground">불러오는 중입니다.</p>
      ) : query.data.items.length > 0 ? (
        children
      ) : filtered ? (
        <Notice title={`조건에 맞는 ${what}${hasFinalConsonant(what) ? "이" : "가"} 없습니다`}>
          <p>검색어나 조건을 바꿔 주세요.</p>
          <Button variant="secondary" className="mt-5" onClick={onReset}>
            조건 지우기
          </Button>
        </Notice>
      ) : (
        <Notice title={empty.title}>
          <p className="mb-5">{empty.text}</p>
          {empty.action}
        </Notice>
      )}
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

/**
 * 휴대폰에서 두 칸만 보이는 표의 칸 너비. 첫 칸이 나머지를 모두 사용
 * 숨긴 머리글이 있으면 td에 지정한 너비가 적용되지 않아 따로 지정
 */
export function PhoneColumns({ last }: { last: string }) {
  return (
    <colgroup className="sm:hidden">
      <col />
      <col className={last} />
    </colgroup>
  );
}
