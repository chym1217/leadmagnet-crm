"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { Panel } from "@/components/admin/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PreviewPanel } from "@/features/templates/html-preview";
import { previewUrl, templateKeys } from "@/features/templates/templates";
import { campaignKeys, createCampaign } from "./campaigns";
import { TemplatePicker } from "./template-picker";

/** @param initialTemplateId 템플릿 상세에서 넘어온 경우 미리 선택할 템플릿 */
export function CampaignCreate({ initialTemplateId }: { initialTemplateId: number | null }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState(initialTemplateId);
  const [errors, setErrors] = useState<{ name?: string; template?: string }>({});
  const create = useMutation({
    mutationFn: createCampaign,
    onSuccess: (campaign) => {
      void queryClient.invalidateQueries({ queryKey: campaignKeys.lists });
      void queryClient.invalidateQueries({ queryKey: templateKeys.all });
      queryClient.setQueryData(campaignKeys.detail(campaign.id), campaign);
      router.push(`/admin/campaigns/${campaign.id}/form`);
    },
  });
  const pending = create.isPending || create.isSuccess;

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = {
      name: name.trim() ? undefined : "캠페인 이름을 입력해 주세요.",
      template: templateId ? undefined : "HTML 템플릿을 선택해 주세요.",
    };
    setErrors(next);
    if (!next.name && !next.template) create.mutate({ name: name.trim(), templateId });
  }

  return (
    <>
      <PageHeader title="캠페인 만들기" back={{ href: "/admin/campaigns", label: "캠페인" }} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_416px]">
        <form onSubmit={submit} noValidate className="grid min-w-0 grid-cols-1 gap-4">
          <Panel>
            <Label htmlFor="campaign-name" className="text-base font-bold">
              캠페인 이름
            </Label>
            <Input
              id="campaign-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="예: 3월 릴스 가이드"
              maxLength={50}
              autoComplete="off"
              className="mt-3"
              aria-invalid={!!errors.name}
              aria-describedby="campaign-name-error"
            />
            <p id="campaign-name-error" role="alert" className="mt-2 text-destructive empty:hidden">
              {errors.name}
            </p>
          </Panel>
          <Panel>
            <h2 className="text-base font-bold">HTML 템플릿</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">신청 폼을 공개하기 전까지 다른 템플릿으로 변경할 수 있습니다.</p>
            <TemplatePicker value={templateId} onChange={setTemplateId} />
            <p role="alert" className="mt-2 text-destructive empty:hidden">
              {errors.template}
            </p>
          </Panel>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <p role="alert" className="mr-auto text-destructive empty:hidden">
              {create.error?.message}
            </p>
            <Button asChild variant="secondary" className="bg-card">
              <Link href="/admin/campaigns">취소</Link>
            </Button>
            <Button type="submit" disabled={pending} className="px-6">
              {pending ? "만드는 중" : "만들기"}
            </Button>
          </div>
        </form>
        <PreviewPanel src={templateId ? previewUrl(templateId) : undefined} emptyText={["템플릿을 선택하면", "미리보기가 표시됩니다."]} />
      </div>
    </>
  );
}
