"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type FormEvent, useState } from "react";
import { DeleteDialog } from "@/components/admin/delete-dialog";
import { FieldError, FormAlert, fieldErrorsOf, formMessageOf, useFieldErrors } from "@/components/admin/form-error";
import { PageHeader } from "@/components/admin/page-header";
import { Notice, Panel } from "@/components/admin/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { type Campaign, campaignKeys, deleteCampaign, renameCampaign, useCampaign } from "./campaigns";
import { FormBadge } from "./form-badge";

const BACK = { href: "/admin/campaigns", label: "캠페인" };
const TABS = [
  { path: "stats", label: "성과" },
  { path: "form", label: "신청 폼" },
  { path: "links", label: "배포 링크" },
  { path: "leads", label: "신청자" },
];

/** 캠페인 상세의 제목과 탭. 탭을 옮겨도 유지 */
export function CampaignLayout({ id, children }: { id: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const campaign = useCampaign(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (campaign.isError) {
    const missing = campaign.error instanceof ApiError && campaign.error.status === 404;
    return (
      <>
        <PageHeader title="캠페인" back={BACK} />
        <Panel>
          <Notice title={missing ? "캠페인을 찾을 수 없습니다" : "캠페인을 불러오지 못했습니다"}>
            {missing ? (
              <p>주소를 확인해 주세요.</p>
            ) : (
              <Button variant="secondary" className="mt-4" onClick={() => campaign.refetch()}>
                다시 시도
              </Button>
            )}
          </Notice>
        </Panel>
      </>
    );
  }
  if (!campaign.data) return <p className="py-14 text-center text-muted-foreground">불러오는 중입니다.</p>;

  const { name, status, templateName, leadCount, createdAt } = campaign.data;
  return (
    <>
      {editing ? (
        <NameForm campaign={campaign.data} onClose={() => setEditing(false)} />
      ) : (
        <PageHeader
          back={BACK}
          description={
            <>
              <span className="wrap-anywhere">{templateName}</span>
              <span>생성일 {formatDateTime(createdAt)}</span>
            </>
          }
          title={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {name}
              <FormBadge status={status} />
            </span>
          }
        >
          <Button variant="secondary" className="bg-card" onClick={() => setEditing(true)}>
            <Pencil aria-hidden />
            이름 수정
          </Button>
          <Button variant="secondary" className="bg-card" onClick={() => setDeleting(true)}>
            <Trash2 aria-hidden />
            삭제
          </Button>
        </PageHeader>
      )}
      <nav aria-label="캠페인 메뉴" className="mb-4 flex gap-6 border-b border-input">
        {TABS.map(({ path, label }) => (
          <Link
            key={path}
            href={`/admin/campaigns/${id}/${path}`}
            aria-current={pathname.endsWith(`/${path}`) ? "page" : undefined}
            className="-mb-px flex h-11 items-center border-b-2 border-transparent text-[15px] font-medium text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:font-bold aria-[current=page]:text-foreground"
          >
            {label}
          </Link>
        ))}
      </nav>
      {children}
      {deleting && (
        <DeleteDialog
          target="캠페인"
          name={name}
          blocked={status === "OPEN" || leadCount > 0 ? "공개 중이거나 신청자가 있는 캠페인은 삭제할 수 없습니다." : null}
          listPath={BACK.href}
          onDelete={() => deleteCampaign(id)}
          onClose={() => setDeleting(false)}
        >
          <ul className="list-disc space-y-1 pl-5">
            <li>신청 폼, 배포 링크, 방문 기록도 함께 삭제됩니다.</li>
            {status === "CLOSED" && <li>통계의 방문 수도 줄어듭니다.</li>}
            <li>삭제하면 되돌릴 수 없습니다.</li>
          </ul>
        </DeleteDialog>
      )}
    </>
  );
}

function NameForm({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(campaign.name);
  const { formRef, errors, show, clear } = useFieldErrors();
  const rename = useMutation({
    mutationFn: (value: string) => renameCampaign(campaign.id, value),
    onSuccess: (updated) => {
      queryClient.setQueryData(campaignKeys.detail(campaign.id), updated);
      void queryClient.invalidateQueries({ queryKey: campaignKeys.lists });
      onClose();
    },
    onError: (error) => show(fieldErrorsOf(error)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    rename.reset();
    if (!show({ name: !trimmed && "캠페인 이름을 입력해 주세요." })) rename.mutate(trimmed);
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mb-5">
      <FormAlert className="mb-3">{formMessageOf(rename.error)}</FormAlert>
      <div className="flex flex-wrap gap-2">
        <Input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            clear((key) => key === "name");
          }}
          onKeyDown={(event) => event.key === "Escape" && onClose()}
          aria-label="캠페인 이름"
          aria-invalid={!!errors.name}
          aria-describedby="rename-error"
          maxLength={50}
          autoComplete="off"
          autoFocus
          className="max-w-110 flex-1 basis-60"
        />
        <Button type="submit" disabled={rename.isPending}>
          {rename.isPending ? "저장하는 중" : "저장"}
        </Button>
        <Button type="button" variant="secondary" className="bg-card" onClick={onClose}>
          취소
        </Button>
      </div>
      <FieldError id="rename-error">{errors.name}</FieldError>
    </form>
  );
}
