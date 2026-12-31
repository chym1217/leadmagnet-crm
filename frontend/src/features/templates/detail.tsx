"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Info, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DeleteDialog } from "@/components/admin/delete-dialog";
import { FormAlert } from "@/components/admin/form-error";
import { PageHeader } from "@/components/admin/page-header";
import { Notice, Panel } from "@/components/admin/panel";
import { Button } from "@/components/ui/button";
import { useCampaigns } from "@/features/campaigns/campaigns";
import { FormBadge } from "@/features/campaigns/form-badge";
import { ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { ActiveBadge } from "./active-badge";
import { FieldList } from "./field-list";
import { PreviewPanel } from "./html-preview";
import { changeActive, deleteTemplate, previewUrl, templateKeys, editableTexts, useTemplate } from "./templates";

const BACK = { href: "/admin/templates", label: "HTML 템플릿" };

export function TemplateDetail({ id }: { id: number }) {
  const queryClient = useQueryClient();
  const template = useTemplate(id);
  const campaignCount = useRecentCampaigns(id).data?.total ?? 0;
  const [deleting, setDeleting] = useState(false);
  const toggle = useMutation({
    mutationFn: changeActive,
    onSuccess: (updated) => {
      queryClient.setQueryData(templateKeys.detail(id), updated);
      void queryClient.invalidateQueries({ queryKey: ["templates", "list"] });
    },
  });

  if (template.isError) {
    const missing = template.error instanceof ApiError && template.error.status === 404;
    return (
      <>
        <PageHeader title="HTML 템플릿" back={BACK} />
        <Panel>
          <Notice title={missing ? "템플릿을 찾을 수 없습니다" : "템플릿을 불러오지 못했습니다"}>
            {missing ? (
              <p>주소를 확인해 주세요.</p>
            ) : (
              <Button variant="secondary" className="mt-4" onClick={() => template.refetch()}>
                다시 시도
              </Button>
            )}
          </Notice>
        </Panel>
      </>
    );
  }
  if (!template.data) return <p className="py-14 text-center text-muted-foreground">불러오는 중입니다.</p>;

  const { name, fileName, active, fields, texts, createdAt } = template.data;
  const editable = editableTexts(texts);
  return (
    <>
      <PageHeader
        back={BACK}
        description={
          <>
            <span className="wrap-anywhere">{fileName}</span>
            <span>{formatDateTime(createdAt)} 등록</span>
          </>
        }
        title={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {name}
            <ActiveBadge active={active} />
          </span>
        }
      >
        <Button
          variant="secondary"
          className="bg-card"
          disabled={toggle.isPending}
          onClick={() => toggle.mutate({ id, active: !active })}
        >
          {active ? "사용 중지" : "다시 사용"}
        </Button>
        <Button variant="secondary" className="bg-card" onClick={() => setDeleting(true)}>
          <Trash2 aria-hidden />
          삭제
        </Button>
        {active && (
          <Button asChild>
            <Link href={`/admin/campaigns/new?template=${id}`}>
              <Plus aria-hidden />
              캠페인 만들기
            </Link>
          </Button>
        )}
      </PageHeader>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_416px]">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <FormAlert>{toggle.error?.message}</FormAlert>
          {!active && (
            <Panel className="flex gap-2.5">
              <Info className="mt-0.5 size-4 flex-none" aria-hidden />
              <p>새 캠페인에서 선택할 수 없습니다. 이미 만든 캠페인은 그대로 신청을 받습니다.</p>
            </Panel>
          )}
          <Panel>
            <h2 className="mb-3 text-base font-bold">
              입력칸 <span className="text-muted-foreground">{fields.length}</span>
            </h2>
            <FieldList fields={fields} />
          </Panel>
          <Panel>
            <h2 className="text-base font-bold">신청 폼 문구</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {editable.length > 0 ? "캠페인에서 수정할 수 있습니다." : "수정할 수 있는 문구가 없어 모든 캠페인에 같은 문구가 표시됩니다."}
            </p>
            <dl className="mt-3 divide-y divide-border border-y border-border empty:hidden">
              {editable.map(({ label, value }) => (
                <div key={label} className="grid gap-x-4 gap-y-0.5 py-3 sm:grid-cols-[6rem_minmax(0,1fr)] sm:items-baseline">
                  <dt className="text-[13px] text-muted-foreground">{label}</dt>
                  <dd className="text-[15px] font-semibold whitespace-pre-line wrap-anywhere">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <UsedCampaigns templateId={id} />
        </div>
        <PreviewPanel src={previewUrl(id)} />
      </div>
      {deleting && (
        <DeleteDialog
          target="템플릿"
          name={name}
          blocked={campaignCount > 0 ? "캠페인에서 사용 중인 템플릿은 삭제할 수 없습니다." : null}
          listPath={BACK.href}
          onDelete={() => deleteTemplate(id)}
          onClose={() => setDeleting(false)}
        >
          <p>등록한 HTML도 함께 삭제되며, 되돌릴 수 없습니다.</p>
        </DeleteDialog>
      )}
    </>
  );
}

const RECENT = 10;
const useRecentCampaigns = (templateId: number) => useCampaigns({ templateId, page: 1, size: RECENT });

function UsedCampaigns({ templateId }: { templateId: number }) {
  const campaigns = useRecentCampaigns(templateId);
  const total = campaigns.data?.total ?? 0;

  return (
    <Panel>
      <h2 className="text-base font-bold">
        사용한 캠페인 {campaigns.data && <span className="text-muted-foreground">{total}</span>}
      </h2>
      {campaigns.isError ? (
        <p className="mt-1 text-destructive">{campaigns.error.message}</p>
      ) : total === 0 ? (
        <p className="mt-1 text-[13px] text-muted-foreground">
          {campaigns.data ? "아직 사용한 캠페인이 없습니다." : "불러오는 중입니다."}
        </p>
      ) : (
        <ul className="mt-3 divide-y border-y">
          {campaigns.data?.items.map((item) => (
            <li key={item.id}>
              <Link href={`/admin/campaigns/${item.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-muted">
                <span className="min-w-0 truncate text-[15px] font-semibold">{item.name}</span>
                <FormBadge status={item.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > RECENT && <p className="mt-2 text-[13px] text-muted-foreground">최근 {RECENT}개만 표시합니다.</p>}
    </Panel>
  );
}
