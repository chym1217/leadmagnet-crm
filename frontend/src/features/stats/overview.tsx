"use client";

import { Filter, ListPanel, Pager, SearchBox, Select, useListState } from "@/components/admin/list";
import { PageHeader } from "@/components/admin/page-header";
import { ChannelStats } from "./channel-stats";
import { MetricsTable, Summary } from "./metrics";
import { PeriodPicker, usePeriod } from "./period";
import { useCampaignStats, useChannelStats } from "./stats";
import { Timeline, UNITS } from "./timeline";

const VIEWS = [
  { value: "campaigns", label: "캠페인별" },
  { value: "channels", label: "채널별" },
  { value: "timeline", label: "기간별" },
];
// 준비 중인 캠페인은 방문이 없으므로 제외
const STATUSES = [
  { value: "OPEN", label: "공개" },
  { value: "CLOSED", label: "중지" },
];
const EMPTY = { title: "선택한 기간에 방문이 없습니다", text: "기간을 바꾸거나 배포 링크를 채널에 올려 주세요." };

/** 통계 메뉴. 모든 캠페인의 성과 */
export function StatsOverview() {
  const list = useListState(10);
  const { preset, period } = usePeriod(list, "30");
  const view = list.pick("view", VIEWS) || "campaigns";
  const unit = UNITS.find(({ value }) => value === list.text("unit"))?.value ?? "DAY";
  const status = list.pick("status", STATUSES);
  const channels = useChannelStats(period);

  return (
    <>
      <PageHeader title="통계" />
      <PeriodPicker list={list} preset={preset} period={period} />
      <Summary total={channels.data?.total} />
      <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row">
        <Filter label="보는 기준" value={view} options={VIEWS} onChange={(value) => list.update({ view: value, q: "", status: "" })} />
        {view === "campaigns" && (
          <div className="flex gap-2">
            <Select label="상태" all="전체 상태" value={status} options={STATUSES} onChange={(value) => list.update({ status: value })} />
            <SearchBox value={list.q} placeholder="캠페인 이름 검색" onSearch={(value) => list.update({ q: value })} />
          </div>
        )}
        {view === "timeline" && <Filter label="묶는 단위" value={unit} options={UNITS} onChange={(value) => list.update({ unit: value })} />}
      </div>
      {view === "campaigns" && <CampaignTable list={list} period={period} status={status} />}
      {view === "channels" && <ChannelStats query={channels} empty={EMPTY} />}
      {view === "timeline" && <Timeline key={unit} period={period} unit={unit} empty={EMPTY} />}
      <div className="mt-4 px-1 text-[13px] text-muted-foreground">
        {view === "campaigns" && <p>선택한 기간에 방문이나 신청이 있었던 캠페인만 표시합니다.</p>}
        <p>같은 사람이 여러 캠페인, 채널, 날짜에 방문하면 전체에서는 1명으로 셉니다. 그래서 줄을 더한 값과 다를 수 있습니다.</p>
      </div>
    </>
  );
}

type CampaignTableProps = { list: ReturnType<typeof useListState>; period: ReturnType<typeof usePeriod>["period"]; status: string };

function CampaignTable({ list, period, status }: CampaignTableProps) {
  const { q, page, size, update } = list;
  const campaigns = useCampaignStats(period, { q, status, page, size });

  return (
    <>
      <ListPanel
        query={campaigns}
        what="캠페인"
        filtered={q !== "" || status !== "" || page > 1}
        onReset={() => update({ q: "", status: "" })}
        empty={EMPTY}
      >
        <MetricsTable
          head="캠페인"
          rows={(campaigns.data?.items ?? []).map((item) => ({
            key: item.id,
            name: item.name,
            href: `/admin/campaigns/${item.id}/stats`,
            metrics: item,
          }))}
        />
      </ListPanel>
      {campaigns.data && campaigns.data.total > 0 && (
        <Pager
          page={page}
          size={size}
          total={campaigns.data.total}
          sizes={[10, 20, 50]}
          unit="개"
          onPage={(value) => update({ page: value })}
          onSize={(value) => update({ size: value })}
        />
      )}
    </>
  );
}
