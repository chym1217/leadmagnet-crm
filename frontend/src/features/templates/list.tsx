"use client";

import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { Filter, ListPanel, Pager, PhoneColumns, SearchBox, useListState } from "@/components/admin/list";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { ActiveBadge } from "./active-badge";
import { useTemplates } from "./templates";

const FILTERS = [
  { value: "", label: "전체" },
  { value: "active", label: "사용" },
  { value: "inactive", label: "사용 안 함" },
];

export function TemplateList() {
  const { q, status, page, size, update, reset } = useListState(10);
  const templates = useTemplates({ q, status, page, size });

  return (
    <>
      <PageHeader title="HTML 템플릿">
        <RegisterButton />
      </PageHeader>
      <div className="mb-3 flex flex-col-reverse justify-between gap-3 sm:flex-row">
        <Filter label="사용 여부" value={status} options={FILTERS} onChange={(value) => update({ status: value })} />
        <SearchBox value={q} placeholder="템플릿이나 파일 이름 검색" onSearch={(value) => update({ q: value })} />
      </div>
      <ListPanel
        query={templates}
        what="템플릿"
        filtered={q !== "" || status !== "" || page > 1}
        onReset={reset}
        empty={{ title: "등록한 HTML 템플릿이 없습니다", text: "AI로 만든 HTML 파일을 등록해 주세요.", action: <RegisterButton /> }}
      >
        <table className="w-full table-fixed text-left">
          <PhoneColumns last="w-28" />
          <thead className="text-[13px] text-muted-foreground max-sm:sr-only">
            <tr className="h-10 *:px-4 *:font-medium">
              <th>템플릿</th>
              <th className="w-[15%]">상태</th>
              <th className="w-[14%] max-md:hidden">사용한 캠페인</th>
              <th className="w-[21%] max-md:hidden">입력칸</th>
              <th className="w-[13%] max-sm:hidden">등록일</th>
              <th className="w-12 max-sm:hidden">
                <span className="sr-only">열기</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {templates.data?.items.map((item) => (
              <tr key={item.id} className="group relative h-14 border-t *:px-3 hover:bg-muted sm:*:px-4">
                <td className="py-2">
                  <Link
                    href={`/admin/templates/${item.id}`}
                    className="block truncate text-[15px] font-semibold after:absolute after:inset-0"
                  >
                    {item.name}
                  </Link>
                  <span className="block truncate text-[13px] text-muted-foreground">{item.fileName}</span>
                </td>
                <td className="max-sm:text-right">
                  <ActiveBadge active={item.active} />
                </td>
                <td className="max-md:hidden">{item.campaignCount}개</td>
                <td className="truncate text-[13px] text-muted-foreground max-md:hidden">{item.fieldLabels.join(", ")}</td>
                <td className="text-[13px] whitespace-nowrap text-muted-foreground max-sm:hidden">{formatDateTime(item.createdAt)}</td>
                <td className="max-sm:hidden">
                  <ChevronRight className="size-4 text-muted-foreground/60 group-hover:text-foreground" aria-hidden />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ListPanel>
      {templates.data && templates.data.total > 0 && (
        <Pager
          page={page}
          size={size}
          total={templates.data.total}
          sizes={[10, 20, 50]}
          unit="개"
          onPage={(value) => update({ page: value })}
          onSize={(value) => update({ size: value })}
        />
      )}
    </>
  );
}

function RegisterButton() {
  return (
    <Button asChild>
      <Link href="/admin/templates/new">
        <Plus aria-hidden />
        HTML 등록
      </Link>
    </Button>
  );
}
