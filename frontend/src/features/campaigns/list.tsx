"use client";

import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { Filter, ListPanel, Pager, PhoneColumns, SearchBox, useListState } from "@/components/admin/list";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { useCampaigns } from "./campaigns";
import { ChannelIcon, CHANNELS } from "./channels";
import { FormBadge } from "./form-badge";

const FILTERS = [
  { value: "", label: "전체" },
  { value: "OPEN", label: "공개" },
  { value: "DRAFT", label: "준비 중" },
  { value: "CLOSED", label: "중지" },
];

export function CampaignList() {
  const { q, status: wanted, page, size, update, reset } = useListState(10);
  const status = FILTERS.some((option) => option.value === wanted) ? wanted : "";
  const campaigns = useCampaigns({ q, status, page, size });

  return (
    <>
      <PageHeader title="캠페인">
        <CreateButton />
      </PageHeader>
      <div className="mb-3 flex flex-col-reverse justify-between gap-3 sm:flex-row">
        <Filter label="상태" value={status} options={FILTERS} onChange={(value) => update({ status: value })} />
        <SearchBox value={q} placeholder="캠페인이나 템플릿 이름 검색" onSearch={(value) => update({ q: value })} />
      </div>
      <ListPanel
        query={campaigns}
        what="캠페인"
        filtered={q !== "" || status !== "" || page > 1}
        onReset={reset}
        empty={{ title: "아직 만든 캠페인이 없습니다", text: "HTML 템플릿을 골라 첫 캠페인을 만들어 주세요.", action: <CreateButton /> }}
      >
        <table className="w-full table-fixed text-left">
          <PhoneColumns last="w-28" />
          <thead className="text-[13px] text-muted-foreground max-sm:sr-only">
            <tr className="h-10 *:px-4 *:font-medium">
              <th>캠페인</th>
              <th className="w-[15%]">상태</th>
              <th className="w-[18%] max-md:hidden">배포 채널</th>
              <th className="w-[11%] text-right max-sm:hidden">신청자</th>
              <th className="w-[16%] max-sm:hidden">생성일</th>
              <th className="w-12 max-sm:hidden">
                <span className="sr-only">열기</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {campaigns.data?.items.map((item) => (
              <tr key={item.id} className="group relative h-14 border-t *:px-3 hover:bg-muted sm:*:px-4">
                <td className="py-2">
                  <Link
                    href={`/admin/campaigns/${item.id}`}
                    className="block truncate text-[15px] font-semibold after:absolute after:inset-0"
                  >
                    {item.name}
                  </Link>
                  <span className="block truncate text-[13px] text-muted-foreground">{item.templateName}</span>
                </td>
                <td className="max-sm:text-right">
                  <FormBadge status={item.status} />
                  <span className="mt-1 block text-[13px] text-muted-foreground sm:hidden">신청자 {item.leadCount.toLocaleString()}명</span>
                </td>
                <td className="max-md:hidden">
                  {item.channels.length === 0 ? (
                    <span className="text-[13px] text-muted-foreground">링크 없음</span>
                  ) : (
                    <span className="flex gap-3">
                      {CHANNELS.filter(({ value }) => item.channels.includes(value)).map(({ value, label }) => (
                        <span key={value} title={label}>
                          <ChannelIcon channel={value} className="size-4.5" />
                          <span className="sr-only">{label}</span>
                        </span>
                      ))}
                    </span>
                  )}
                </td>
                <td className="text-right tabular-nums max-sm:hidden">{item.leadCount.toLocaleString()}명</td>
                <td className="text-[13px] whitespace-nowrap text-muted-foreground max-sm:hidden">{formatDateTime(item.createdAt)}</td>
                <td className="max-sm:hidden">
                  <ChevronRight className="size-4 text-muted-foreground/60 group-hover:text-foreground" aria-hidden />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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

function CreateButton() {
  return (
    <Button asChild>
      <Link href="/admin/campaigns/new">
        <Plus aria-hidden />
        캠페인 만들기
      </Link>
    </Button>
  );
}
