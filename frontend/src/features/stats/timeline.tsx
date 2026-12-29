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

/** 같은 값이 아래 표에도 있어 화면 낭독기에서는 생략 */
function VisitorChart({ items, unit }: { items: TimeStat[]; unit: Unit }) {
  const [picked, setPicked] = useState<string>();
  const highest = Math.max(...items.map(({ visitors }) => visitors), 1);
  const current = items.find(({ from }) => from === picked) ?? items.at(-1);
  if (!current || items.length < 2) return null;

  return (
    <div className="mb-3 border-b px-3 pt-3 pb-4 sm:px-4" aria-hidden>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 text-[13px] text-muted-foreground">
        <p className="font-medium">방문자 추이</p>
        <p className="tabular-nums">
          {rangeLabel(current, unit)} <strong className="ml-1 font-semibold text-foreground">방문자 {current.visitors.toLocaleString()}명</strong>
          <span className="ml-2">신청 {current.leads.toLocaleString()}건</span>
        </p>
      </div>
      <div className="overflow-x-auto">
        <div className="flex h-32 min-w-full border-b border-input" onPointerLeave={() => setPicked(undefined)}>
          {items.map((item) => (
            // 낮은 막대도 고르기 쉽도록 전체 높이에서 반응
            <span
              key={item.from}
              onPointerEnter={() => setPicked(item.from)}
              onPointerDown={() => setPicked(item.from)}
              className="flex min-w-1 flex-1 items-end justify-center px-px"
            >
              <span
                className={cn("w-full max-w-10 rounded-t-sm", item === current ? "bg-primary" : "bg-primary/30")}
                style={{ height: `${(item.visitors / highest) * 100}%` }}
              />
            </span>
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>{dots(items[0].from)}</span>
        <span>{dots(items.at(-1)!.to)}</span>
      </div>
    </div>
  );
}
