import Link from "next/link";
import { Help } from "@/components/admin/help";
import { cn } from "@/lib/utils";
import type { Metrics } from "./stats";

export const formatRate = (rate: number | null) => (rate === null ? "-" : `${rate.toFixed(1)}%`);

/** 헷갈리기 쉬운 지표의 설명 */
const HELP: Record<string, string> = {
  방문: "링크를 연 횟수입니다. 같은 사람이 30분 안에 다시 열면 1회로 셉니다.",
  방문자: "링크를 연 사람 수입니다. 같은 사람이 여러 번 열어도 1명으로 셉니다.",
};

/** 지표 4개의 합계 */
export function Summary({ total }: { total?: Metrics }) {
  const items: [string, string | undefined][] = [
    ["방문", total?.visits.toLocaleString()],
    ["방문자", total?.visitors.toLocaleString()],
    ["신청", total?.leads.toLocaleString()],
    ["전환율", total && formatRate(total.conversionRate)],
  ];
  return (
    <dl aria-label="전체 성과" className="mb-6 grid grid-cols-2 gap-y-5 rounded-2xl bg-card px-2 py-5 sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="px-4 sm:not-first:border-l">
          <dt className="flex items-center gap-1 text-[13px] text-muted-foreground">
            {label}
            {HELP[label] && <Help label={label}>{HELP[label]}</Help>}
          </dt>
          <dd className="mt-0.5 text-2xl font-bold tracking-tight tabular-nums">{value ?? <span className="text-muted-foreground">…</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

type Row = { key: string | number; name: React.ReactNode; href?: string; metrics: Metrics };

/** 이름과 지표 4개의 표. 휴대폰에서는 이름 아래에 지표를 한 줄로 표시 */
export function MetricsTable({ head, rows }: { head: string; rows: Row[] }) {
  // 막대는 표에서 가장 높은 전환율을 기준으로 표시
  const highest = Math.max(...rows.map(({ metrics }) => metrics.conversionRate ?? 0), 0);
  return (
    <table className="w-full table-fixed text-left">
      <thead className="text-[13px] text-muted-foreground max-sm:hidden">
        <tr className="h-10 *:px-4 *:font-medium">
          <th>{head}</th>
          <th className="w-[13%] text-right">방문</th>
          <th className="w-[13%] text-right">방문자</th>
          <th className="w-[13%] text-right">신청</th>
          <th className="w-[28%] text-right">전환율</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, name, href, metrics }, index) => (
          <tr
            key={key}
            className={cn(
              "relative h-12 *:px-4 max-sm:grid max-sm:h-auto max-sm:grid-cols-4 max-sm:gap-y-1.5 max-sm:py-3 max-sm:*:px-3",
              index > 0 ? "border-t" : "sm:border-t",
              href && "hover:bg-muted",
            )}
          >
            <td className="font-semibold max-sm:col-span-4">
              {href ? (
                <Link href={href} className="block truncate text-[15px] after:absolute after:inset-0">
                  {name}
                </Link>
              ) : (
                name
              )}
            </td>
            <Value label="방문">{metrics.visits.toLocaleString()}</Value>
            <Value label="방문자">{metrics.visitors.toLocaleString()}</Value>
            <Value label="신청">{metrics.leads.toLocaleString()}</Value>
            <Value label="전환율">
              <span className="flex items-center gap-3 sm:justify-end">
                <span className="h-2 min-w-0 flex-1 max-sm:hidden" aria-hidden>
                  <span
                    className="block h-full rounded-r-sm bg-primary"
                    style={{ width: `${highest ? ((metrics.conversionRate ?? 0) / highest) * 100 : 0}%` }}
                  />
                </span>
                <span className="font-semibold sm:w-14">{formatRate(metrics.conversionRate)}</span>
              </span>
            </Value>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Value({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <td className="tabular-nums sm:text-right">
      <span className="block text-xs text-muted-foreground sm:hidden">{label}</span>
      {children}
    </td>
  );
}
