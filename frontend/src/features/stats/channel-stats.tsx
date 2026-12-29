import { ListPanel } from "@/components/admin/list";
import { ChannelIcon, CHANNELS } from "@/features/campaigns/channels";
import { MetricsTable } from "./metrics";
import type { useChannelStats } from "./stats";

/** 방문이나 신청이 있는 채널을 전환율이 높은 순서로 표시 */
export function ChannelStats({ query, empty }: { query: ReturnType<typeof useChannelStats>; empty: { title: string; text: string } }) {
  const channels = query.data?.channels
    .filter(({ visits, leads }) => visits + leads > 0)
    .sort((a, b) => (b.conversionRate ?? -1) - (a.conversionRate ?? -1));

  return (
    <ListPanel query={{ ...query, data: channels && { items: channels } }} what="채널" filtered={false} onReset={() => {}} empty={empty}>
      <MetricsTable
        head="채널"
        rows={(channels ?? []).map(({ channel, ...metrics }) => ({
          key: channel,
          name: (
            <span className="flex items-center gap-2.5">
              <ChannelIcon channel={channel} className="size-4.5 flex-none" />
              {CHANNELS.find(({ value }) => value === channel)?.label}
            </span>
          ),
          metrics,
        }))}
      />
    </ListPanel>
  );
}
