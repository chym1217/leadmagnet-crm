"use client";

import { useState } from "react";
import { ListPanel } from "@/components/admin/list";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MetricsTable } from "./metrics";
import { type Period, type TimeStat, type Unit, useTimeline } from "./stats";

export const UNITS: { value: Unit; label: string }[] = [
  { value: "DAY", label: "일별" },
  { value: "WEEK", label: "주별" },
  { value: "MONTH", label: "월별" },
];
const FIRST_ROWS = 10;
/** 날짜 하나의 너비(약 32px)와 사이 간격 */
const TICK_WIDTH = 50;
const WEEKDAYS = "일월화수목금토";

const dots = (date: string) => date.replaceAll("-", ".");

function rangeLabel({ from, to }: TimeStat, unit: Unit) {
  if (unit === "DAY") return `${dots(from)} (${WEEKDAYS[new Date(from).getUTCDay()]})`;
  if (unit === "WEEK") return from === to ? dots(from) : `${dots(from)} ~ ${dots(to.slice(5))}`;
  return `${from.slice(0, 4)}년 ${Number(from.slice(5, 7))}월`;
}

type Props = { period: Period; unit: Unit; campaignId?: number; empty: { title: string; text: string } };

/** 방문자 막대그래프와 최근 날짜부터 표시하는 표 */
export function Timeline({ period, unit, campaignId, empty }: Props) {
  const timeline = useTimeline(period, unit, campaignId);
  const [all, setAll] = useState(false);
  const items = timeline.data?.items ?? [];
  const newest = items.toReversed();

  return (
    <ListPanel query={timeline} what="기간" filtered={false} onReset={() => {}} empty={empty}>
      <VisitorChart items={items} unit={unit} />
      <MetricsTable
        head="기간"
        rows={(all ? newest : newest.slice(0, FIRST_ROWS)).map((item) => ({ key: item.from, name: rangeLabel(item, unit), metrics: item }))}
      />
      {!all && items.length > FIRST_ROWS && (
        <Button variant="secondary" className="mx-2 mt-2 mb-1 w-[calc(100%-1rem)]" onClick={() => setAll(true)}>
          {items.length - FIRST_ROWS}개 더 보기
        </Button>
      )}
    </ListPanel>
  );
}

/** 막대 아래의 짧은 날짜. 주별은 시작하는 날 */
const tickLabel = ({ from }: TimeStat, unit: Unit) => (unit === "MONTH" ? `${Number(from.slice(5, 7))}월` : dots(from.slice(5)));

function watchWidth(element: HTMLElement | null, onChange: (width: number) => void) {
  if (!element) return;
  const observer = new ResizeObserver(() => onChange(element.clientWidth));
  observer.observe(element);
  return () => observer.disconnect();
}

/** 날짜가 많아 옆으로 넘치면 최근 날짜부터 표시 */
function scrollToLatest(element: HTMLDivElement | null) {
  if (element) element.scrollLeft = element.scrollWidth;
}

/** 같은 값이 아래 표에도 있어 화면 낭독기에서는 생략 */
function VisitorChart({ items, unit }: { items: TimeStat[]; unit: Unit }) {
  const [picked, setPicked] = useState<string>();
  const [width, setWidth] = useState(0);
  const highest = Math.max(...items.map(({ visitors }) => visitors), 1);
  const found = items.findIndex(({ from }) => from === picked);
  const index = found === -1 ? items.length - 1 : found;
  const current = items[index];
  if (!current || items.length < 2) return null;

  // 날짜가 겹치지 않도록 그래프 너비에 맞춰 최근 날짜부터 몇 칸마다 표시
  const step = width ? Math.ceil((TICK_WIDTH * items.length) / width) : items.length;
  // 말풍선이 양 끝에서 잘리지 않도록 위치만큼 왼쪽으로 이동
  const position = ((index + 0.5) / items.length) * 100;

  return (
    <div className="mb-3 border-b px-1 pt-3 pb-3 sm:px-2" aria-hidden>
      <p className="mb-2 px-2 text-[13px] font-medium text-muted-foreground">방문자 추이</p>
      <div ref={scrollToLatest} className="overflow-x-auto px-3">
        <div ref={(element) => watchWidth(element, setWidth)} className="relative w-max min-w-full pt-15" onPointerLeave={() => setPicked(undefined)}>
          <div
            className="pointer-events-none absolute top-0 rounded-lg bg-primary px-3 py-1.5 text-center text-xs whitespace-nowrap text-primary-foreground tabular-nums"
            style={{ left: `${position}%`, transform: `translateX(-${position}%)` }}
          >
            <p className="text-[13px] font-bold">{rangeLabel(current, unit)}</p>
            <p>
              방문자 {current.visitors.toLocaleString()}명, 신청 {current.leads.toLocaleString()}건
            </p>
          </div>
          <div className="flex">
            {items.map((item, order) => (
              // 낮은 막대도 고르기 쉽도록 전체 높이에서 반응
              <div
                key={item.from}
                onPointerEnter={() => setPicked(item.from)}
                onPointerDown={() => setPicked(item.from)}
                className="min-w-1 flex-1"
              >
                <div className="flex h-32 items-end justify-center border-b border-input px-px">
                  <div
                    className={cn("w-full max-w-10 rounded-t-sm", item === current ? "bg-primary" : "bg-primary/30")}
                    style={{ height: `${(item.visitors / highest) * 100}%` }}
                  />
                </div>
                <div className="relative h-6 text-xs text-muted-foreground tabular-nums">
                  {(items.length - 1 - order) % step === 0 && (
                    <span className="absolute top-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap">{tickLabel(item, unit)}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
