"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Info } from "lucide-react";
import { useEffect, useState } from "react";
import { FieldError } from "@/components/admin/form-error";
import { Notice, Panel } from "@/components/admin/panel";
import { Button } from "@/components/ui/button";
import { campaignKeys, createLink, type Link, useCampaign, useLinks } from "./campaigns";
import { type Channel, ChannelIcon, CHANNELS } from "./channels";

export function CampaignLinks({ id }: { id: number }) {
  const queryClient = useQueryClient();
  const status = useCampaign(id).data?.status;
  const links = useLinks(id);
  const [copied, setCopied] = useState<{ channel: Channel } | null>(null);
  const [copyFailed, setCopyFailed] = useState<Channel | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const create = useMutation({
    mutationFn: (channel: Channel) => createLink(id, channel),
    onSuccess: (link) => {
      queryClient.setQueryData<Link[]>(campaignKeys.links(id), (previous = []) => [
        ...previous.filter((item) => item.channel !== link.channel),
        link,
      ]);
      void queryClient.invalidateQueries({ queryKey: campaignKeys.lists });
    },
  });

  async function copy(channel: Channel, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopyFailed(null);
      setCopied({ channel });
    } catch {
      setCopied(null);
      setCopyFailed(channel);
    }
  }

  if (links.isError) {
    return (
      <Panel>
        <Notice title="배포 링크를 불러오지 못했습니다">
          <p>{links.error.message}</p>
          <Button variant="secondary" className="mt-4" onClick={() => links.refetch()}>
            다시 시도
          </Button>
        </Notice>
      </Panel>
    );
  }
  if (!links.data) return <p className="py-14 text-center text-muted-foreground">불러오는 중입니다.</p>;

  return (
    <div className="grid gap-4">
      {status && status !== "OPEN" && (
        <Panel className="flex gap-2.5">
          <Info className="mt-0.5 size-4 flex-none" aria-hidden />
          <p>
            {status === "DRAFT"
              ? "링크를 미리 만들 수 있습니다. 신청은 신청 폼을 공개한 뒤에 받습니다."
              : "신청 받기를 중지했습니다. 링크로 들어와도 신청할 수 없습니다."}
          </p>
        </Panel>
      )}
      <Panel>
        <h2 className="text-base font-bold">채널별 배포 링크</h2>
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[13px] text-muted-foreground">
          <li>채널마다 해당 링크를 올려 주세요.</li>
          <li>방문자가 들어온 링크로 채널을 구분합니다.</li>
          <li>주소를 누르면 새 창에서 신청 폼이 열립니다.</li>
        </ul>
        <ul aria-label="배포 링크" className="mt-4 divide-y border-y">
          {CHANNELS.map(({ value, label }) => {
            const link = links.data.find((item) => item.channel === value);
            const url = link && window.location.origin + link.path;
            const isCopied = copied?.channel === value;
            const creating = create.isPending && create.variables === value;
            return (
              <li key={value} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)_auto]">
                <span className="flex items-center gap-3 text-[15px] font-bold">
                  <span className="grid size-8 flex-none place-items-center rounded-lg bg-muted">
                    <ChannelIcon channel={value} className="size-4.5" />
                  </span>
                  {label}
                </span>
                <span className={`min-w-0 wrap-anywhere max-sm:order-1 max-sm:col-span-2 ${url ? "" : "text-muted-foreground"}`}>
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener"
                      className="inline-block rounded-sm py-1 underline decoration-border underline-offset-4 outline-none hover:decoration-current focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {url}
                      <span className="sr-only"> (새 창)</span>
                    </a>
                  ) : (
                    "아직 링크가 없습니다."
                  )}
                </span>
                {url ? (
                  <Button variant="secondary" aria-label={`${label} 링크 복사`} onClick={() => copy(value, url)} className="min-w-24">
                    {isCopied ? <Check aria-hidden /> : <Copy aria-hidden />}
                    {isCopied ? "복사됨" : "복사"}
                  </Button>
                ) : (
                  <Button disabled={create.isPending} aria-label={`${label} 링크 만들기`} onClick={() => create.mutate(value)}>
                    {creating ? "만드는 중" : "링크 만들기"}
                  </Button>
                )}
                <span role="alert" className="col-span-full max-sm:order-2 empty:hidden sm:col-start-2">
                  <FieldError className="mt-0">
                    {copyFailed === value
                      ? "복사하지 못했습니다. 주소를 직접 선택해 복사해 주세요."
                      : create.variables === value && create.error?.message}
                  </FieldError>
                </span>
                <span role="status" className="sr-only">
                  {isCopied && `${label} 링크를 복사했습니다.`}
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
