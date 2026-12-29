"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Dialog } from "@/components/admin/dialog";
import { Filter, ListPanel, Pager, SearchBox, useListState } from "@/components/admin/list";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import type { Page } from "@/features/templates/templates";
import { api } from "@/lib/api";
import { formatDateTime, formatPhone } from "@/lib/format";
import type { FormField } from "./campaigns";
import { type Channel, ChannelIcon, ChannelName, CHANNELS } from "./channels";

type Answer = { key: string; label: string; kind: FormField["kind"]; values: string[] };
/** answers는 이름, 이메일, 연락처를 뺀 나머지 답변 */
type LeadItem = {
  id: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  answers: Answer[];
  marketingAgreed: boolean | null;
  channel: Channel;
  createdAt: string;
};
type Lead = {
  id: number;
  channel: Channel;
  answers: Answer[];
  consentedAt: string;
  consentText: string;
  marketingAgreed: boolean | null;
  createdAt: string;
};

// 휴대폰에서는 한 줄에 들어가도록 이름만 표시
const CHANNEL_FILTERS = [
  { value: "", label: "전체" },
  ...CHANNELS.map(({ value, label }) => ({
    value,
    label: (
      <>
        <ChannelIcon channel={value} className="size-4.5 flex-none max-sm:hidden" />
        {label}
      </>
    ),
  })),
];
const MARKETING = [
  { value: "true", label: "광고 동의" },
  { value: "false", label: "광고 미동의" },
];
const SEARCH_BY = [
  { value: "NAME", label: "이름" },
  { value: "EMAIL", label: "이메일" },
  { value: "PHONE", label: "연락처" },
];
const marketingLabel = (agreed: boolean | null) => (agreed === null ? "-" : agreed ? "동의" : "미동의");
const channelLabel = (channel: Channel) => CHANNELS.find(({ value }) => value === channel)?.label ?? channel;

export function CampaignLeads({ id }: { id: number }) {
  const { q, page, size, pick, pickAll, toggle, update, reset } = useListState(20);
  const channels = pickAll("channel", CHANNELS);
  const marketing = pick("marketing", MARKETING);
  const searchBy = pick("searchBy", SEARCH_BY);
  const filtered = q !== "" || channels.length > 0 || marketing !== "";
  const [opened, setOpened] = useState<LeadItem | null>(null);
  const leads = useQuery({
    queryKey: ["leads", "list", id, { q, channels, marketing, searchBy, page, size }],
    queryFn: () => {
      const query = new URLSearchParams({ q, page: String(page), size: String(size) });
      if (channels.length > 0) query.set("channel", channels.join(","));
      if (marketing) query.set("marketing", marketing);
      if (searchBy) query.set("searchBy", searchBy);
      return api.get<Page<LeadItem> & { channelCounts: Record<Channel, number> }>(`/api/admin/campaigns/${id}/leads?${query}`);
    },
    // 페이지를 넘기는 동안 이전 목록 유지
    placeholderData: (previous) => previous,
  });

  // 검색어와 동의 여부에 맞는 채널별 인원수
  const counts = leads.data?.channelCounts;

  // 공개한 뒤에는 입력칸이 고정되므로 가장 최근 신청의 항목을 열로 사용
  const extras = leads.data?.items[0]?.answers ?? [];

  return (
    <>
      <div className="mb-3 flex flex-col justify-between gap-2 lg:flex-row">
        <div className="flex flex-col gap-2 sm:flex-row">
          {/* 채널은 여러 개 선택 가능. 전체를 누르면 모두 해제 */}
          <div className="max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4">
            <Filter
              label="채널"
              value={channels.length > 0 ? channels : [""]}
              options={CHANNEL_FILTERS}
              onChange={(value) => (value ? toggle("channel", value) : update({ channel: "" }))}
            />
          </div>
          <Select
            label="광고 수신 동의"
            all="전체 동의 여부"
            value={marketing}
            options={MARKETING}
            onChange={(value) => update({ marketing: value })}
          />
        </div>
        <div className="flex gap-2">
          <Select label="검색할 항목" all="전체 항목" value={searchBy} options={SEARCH_BY} onChange={(value) => update({ searchBy: value })} />
          <SearchBox
            value={q}
            placeholder={`${SEARCH_BY.find(({ value }) => value === searchBy)?.label ?? "이름, 이메일, 연락처"} 검색`}
            onSearch={(value) => update({ q: value })}
          />
        </div>
      </div>
      {/* 버튼에 넣으면 숫자가 바뀔 때 버튼이 움직이므로 따로 표시 */}
      {counts && (
        <ul aria-label="채널별 인원수" className="mt-4 mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[13px] text-muted-foreground tabular-nums sm:gap-x-5">
          <li className="border-r border-input pr-3 sm:pr-5">
            전체 <CountText value={Object.values(counts).reduce((sum, count) => sum + count, 0)} />
          </li>
          {CHANNELS.map(({ value, label }) => (
            <li key={value} title={label} className="flex items-center gap-1.5">
              <ChannelIcon channel={value} className="size-4 flex-none" />
              <span className="sr-only">{label} </span>
              <CountText value={counts[value]} />
            </li>
          ))}
        </ul>
      )}
      <ListPanel
        query={leads}
        what="신청자"
        filtered={filtered || page > 1}
        onReset={reset}
        empty={{
          title: "아직 신청자가 없습니다",
          text: "배포 링크를 SNS에 올리면 신청자가 여기에 표시됩니다.",
          action: (
            <Button asChild variant="secondary">
              <Link href={`/admin/campaigns/${id}/links`}>배포 링크 보기</Link>
            </Button>
          ),
        }}
      >
        <div className="sm:overflow-x-auto">
          <table className="w-full text-left max-sm:table-fixed sm:whitespace-nowrap">
            <thead className="text-[13px] text-muted-foreground max-sm:sr-only">
              <tr className="h-9 *:px-4 *:font-medium">
                <th className="w-px">순번</th>
                <th>이름</th>
                <th>이메일</th>
                <th>연락처</th>
                {extras.map(({ key, label }) => (
                  <th key={key} className="max-w-50 truncate" title={label}>
                    {label}
                  </th>
                ))}
                <th>개인정보 동의</th>
                <th>광고 수신 동의</th>
                <th>채널</th>
                <th>신청 시각</th>
              </tr>
            </thead>
            <tbody>
              {leads.data?.items.map((lead, index) => (
                <tr key={lead.id} className="relative h-9 border-t *:px-3 *:py-1.5 hover:bg-muted max-sm:align-top sm:*:px-4">
                  {/* 최근 신청이 가장 큰 번호 */}
                  <td className="text-[13px] text-muted-foreground tabular-nums max-sm:hidden">
                    {(leads.data.total - (leads.data.page - 1) * leads.data.size - index).toLocaleString()}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => setOpened(lead)}
                      aria-label={`${title(lead)} 신청 내용 보기`}
                      className="block w-full cursor-pointer truncate text-left font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                    >
                      {/* 휴대폰에서는 첫 칸만 보이므로 이름이 없으면 연락 수단 표시 */}
                      <span className="sm:hidden">{title(lead)}</span>
                      <span className="max-sm:hidden">{lead.name ?? "-"}</span>
                    </button>
                    <div className="text-[13px] text-muted-foreground *:truncate sm:hidden">
                      {lead.name && <p>{lead.email ?? formatPhone(lead.phone)}</p>}
                      {lead.answers
                        .filter(({ values }) => values.length > 0)
                        .map(({ key, label, values }) => (
                          <p key={key}>
                            {label}: {values.join(", ")}
                          </p>
                        ))}
                    </div>
                  </td>
                  <td className="max-w-60 truncate max-sm:hidden">{lead.email ?? "-"}</td>
                  <td className="tabular-nums max-sm:hidden">{lead.phone ? formatPhone(lead.phone) : "-"}</td>
                  {extras.map(({ key }) => {
                    const text = lead.answers.find((answer) => answer.key === key)?.values.join(", ") || "-";
                    return (
                      <td key={key} className="max-w-50 truncate max-sm:hidden">
                        {text}
                      </td>
                    );
                  })}
                  <td className="max-sm:hidden">동의</td>
                  <td className={`max-sm:hidden ${lead.marketingAgreed ? "" : "text-muted-foreground"}`}>{marketingLabel(lead.marketingAgreed)}</td>
                  <td className="max-sm:w-34">
                    <span className="flex items-center gap-2 text-[13px] max-sm:justify-end">
                      <ChannelName channel={lead.channel} />
                    </span>
                    <div className="text-right text-[13px] whitespace-nowrap text-muted-foreground sm:hidden">
                      <p>{formatDateTime(lead.createdAt)}</p>
                      <p>개인정보 동의</p>
                      {lead.marketingAgreed !== null && <p>광고 {marketingLabel(lead.marketingAgreed)}</p>}
                    </div>
                  </td>
                  <td className="text-[13px] text-muted-foreground max-sm:hidden">{formatDateTime(lead.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ListPanel>
      {leads.data && leads.data.total > 0 && (
        <Pager
          page={page}
          size={size}
          total={leads.data.total}
          sizes={[20, 50, 100]}
          unit="명"
          onPage={(value) => update({ page: value })}
          onSize={(value) => update({ size: value })}
        />
      )}
      {opened && <LeadDialog item={opened} onClose={() => setOpened(null)} />}
    </>
  );
}

const title = (lead: LeadItem) => lead.name ?? lead.email ?? formatPhone(lead.phone);

const CountText = ({ value }: { value: number }) => <strong className="font-semibold text-foreground">{value.toLocaleString()}명</strong>;

type SelectProps = { label: string; all: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void };

/** 목록 조건 하나를 고르는 드롭다운 */
function Select({ label, all, value, options, onChange }: SelectProps) {
  return (
    <NativeSelect
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="flex-none sm:w-36 [&_select]:border-transparent [&_select]:hover:border-input sm:[&_select]:h-9.5"
    >
      <option value="">{all}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  );
}

function LeadDialog({ item, onClose }: { item: LeadItem; onClose: () => void }) {
  const lead = useQuery({ queryKey: ["leads", "detail", item.id], queryFn: () => api.get<Lead>(`/api/admin/leads/${item.id}`) });

  return (
    <Dialog title={title(item)} onClose={onClose}>
      <p className="mt-1 text-[13px] text-muted-foreground">
        {formatDateTime(item.createdAt)}, {channelLabel(item.channel)}에서 신청
      </p>
      {lead.isError ? (
        <div role="alert" className="py-8 text-center text-destructive">
          <p>{lead.error.message}</p>
          <Button variant="secondary" className="mt-4" onClick={() => lead.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : !lead.data ? (
        <p className="py-8 text-center text-muted-foreground">불러오는 중입니다.</p>
      ) : (
        <>
          <dl className="mt-4 divide-y border-y *:grid *:grid-cols-[7rem_minmax(0,1fr)] *:gap-3 *:py-2.5 [&_dt]:text-muted-foreground [&_dt]:wrap-anywhere">
            {lead.data.answers.map(({ key, label, kind, values }) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd className="whitespace-pre-wrap wrap-anywhere">
                  {values.length === 0 ? "-" : kind === "PHONE" ? formatPhone(values[0]) : values.join(", ")}
                </dd>
              </div>
            ))}
            <div>
              <dt>개인정보 동의</dt>
              <dd>동의함 ({formatDateTime(lead.data.consentedAt)})</dd>
            </div>
            <div>
              <dt>광고 수신 동의</dt>
              <dd>{lead.data.marketingAgreed === null ? "받지 않는 폼" : lead.data.marketingAgreed ? "동의함" : "동의하지 않음"}</dd>
            </div>
          </dl>
          <h3 className="mt-5 font-bold">동의할 때 본 문구</h3>
          <p className="mt-2 rounded-xl bg-muted p-3.5 text-[13px] whitespace-pre-wrap wrap-anywhere">{lead.data.consentText}</p>
        </>
      )}
      <form method="dialog" className="mt-5 flex justify-end">
        <Button variant="secondary">닫기</Button>
      </form>
    </Dialog>
  );
}
