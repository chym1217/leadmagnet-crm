"use client";

import { useEffect, useRef } from "react";
import { Filter, type useListState } from "@/components/admin/list";
import type { Period } from "./stats";

const PRESETS = [
  { value: "7", label: "최근 7일" },
  { value: "30", label: "최근 30일" },
  { value: "month", label: "이번 달" },
  { value: "all", label: "전체" },
];
const FIRST_DAY = "2000-01-01";

/** 한국 날짜. 2026-12-29 */
const koreanDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
const today = () => koreanDate.format(new Date());

function daysBefore(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
}

function rangeOf(preset: string): Period {
  const to = today();
  if (preset === "all") return { from: "", to: "" };
  return { from: preset === "month" ? `${to.slice(0, 8)}01` : daysBefore(to, Number(preset) - 1), to };
}

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= FIRST_DAY && value <= today();

type ListState = ReturnType<typeof useListState>;

/** 주소에 저장한 기간. 직접 고른 날짜는 from과 to, 나머지는 period */
export function usePeriod(list: ListState, defaultPreset: "30" | "all") {
  const from = list.text("from");
  const to = list.text("to");
  if (isDate(from) && isDate(to) && from <= to) return { preset: "", period: { from, to } };
  const preset = list.pick("period", PRESETS) || defaultPreset;
  return { preset, period: rangeOf(preset) };
}

type Props = { list: ListState; preset: string; period: Period };

export function PeriodPicker({ list, preset, period }: Props) {
  // 시작일이 종료일보다 늦어지면 같은 날로 맞춤
  function pick(changed: Partial<Period>) {
    const from = changed.from ?? (period.from || changed.to!);
    const to = changed.to ?? (period.to || today());
    list.update({ period: "", from: changed.to && from > to ? to : from, to: changed.from && from > to ? from : to });
  }

  return (
    <div className="mb-3 flex flex-col justify-between gap-2 md:flex-row">
      <div className="max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4">
        <Filter label="기간" value={preset} options={PRESETS} onChange={(value) => list.update({ period: value, from: "", to: "" })} />
      </div>
      <div className="flex items-center gap-2 text-muted-foreground">
        <DateInput label="시작일" value={period.from} onPick={(from) => pick({ from })} />
        ~
        <DateInput label="종료일" value={period.to} onPick={(to) => pick({ to })} />
      </div>
    </div>
  );
}

function DateInput({ label, value, onPick }: { label: string; value: string; onPick: (value: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current && ref.current.value !== value) ref.current.value = value;
  }, [value]);

  return (
    <input
      ref={ref}
      type="date"
      aria-label={label}
      defaultValue={value}
      min={FIRST_DAY}
      max={today()}
      // 연도를 입력하는 중의 날짜(0002년)는 무시하고, 칸을 벗어날 때 원래 값으로 복원
      onChange={(event) => isDate(event.target.value) && onPick(event.target.value)}
      onBlur={(event) => {
        if (!isDate(event.target.value)) event.target.value = value;
      }}
      className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-card px-3 text-base text-foreground tabular-nums outline-none hover:border-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring sm:h-9.5 md:w-36 md:flex-none md:text-sm"
    />
  );
}
