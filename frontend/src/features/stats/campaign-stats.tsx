"use client";

import { Filter, useListState } from "@/components/admin/list";
import { ChannelStats } from "./channel-stats";
import { Summary } from "./metrics";
import { PeriodPicker, usePeriod } from "./period";
import { useChannelStats } from "./stats";
import { Timeline, UNITS } from "./timeline";

const VIEWS = [
  { value: "channels", label: "채널별" },
  { value: "timeline", label: "기간별" },
];

/** 캠페인 상세의 성과 탭. 처음에는 전체 기간 */
export function CampaignStats({ id }: { id: number }) {
  const list = useListState(10);
  const { preset, period } = usePeriod(list, "all");
  const view = list.pick("view", VIEWS) || "channels";
  const unit = UNITS.find(({ value }) => value === list.text("unit"))?.value ?? "DAY";
  const channels = useChannelStats(period, id);
  const empty =
    preset === "all"
      ? { title: "아직 방문이 없습니다", text: "배포 링크를 채널에 올리면 여기에 성과가 쌓입니다." }
      : { title: "선택한 기간에 방문이 없습니다", text: "기간을 바꿔 주세요." };

  return (
    <>
      <PeriodPicker list={list} preset={preset} period={period} />
      <Summary total={channels.data?.total} />
      <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row">
        <Filter label="보는 기준" value={view} options={VIEWS} onChange={(value) => list.update({ view: value })} />
        {view === "timeline" && <Filter label="묶는 단위" value={unit} options={UNITS} onChange={(value) => list.update({ unit: value })} />}
      </div>
      {view === "channels" ? (
        <ChannelStats query={channels} empty={empty} />
      ) : (
        <Timeline key={unit} period={period} unit={unit} campaignId={id} empty={empty} />
      )}
      <div className="mt-4 px-1 text-[13px] text-muted-foreground">
        <p>같은 사람이 여러 채널이나 날짜에 방문하면 전체에서는 1명으로 셉니다. 그래서 줄을 더한 값과 다를 수 있습니다.</p>
      </div>
    </>
  );
}
