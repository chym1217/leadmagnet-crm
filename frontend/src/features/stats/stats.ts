import { useQuery } from "@tanstack/react-query";
import type { FormStatus } from "@/features/campaigns/campaigns";
import type { Channel } from "@/features/campaigns/channels";
import type { Page } from "@/features/templates/templates";
import { api } from "@/lib/api";

/** conversionRate는 %. 방문자가 0명이면 null */
export type Metrics = { visits: number; visitors: number; leads: number; conversionRate: number | null };
export type CampaignStat = Metrics & { id: number; name: string; status: FormStatus };
export type ChannelStat = Metrics & { channel: Channel };
export type TimeStat = Metrics & { from: string; to: string };
export type Unit = "DAY" | "WEEK" | "MONTH";
/** 한국 날짜(2026-12-29). 비어 있으면 제한 없음 */
export type Period = { from: string; to: string };

const search = (values: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(values).flatMap(([key, value]) => (value ? [[key, String(value)]] : [])));

export const useCampaignStats = (period: Period, params: { q: string; status: string; page: number; size: number }) =>
  useQuery({
    queryKey: ["stats", "campaigns", period, params],
    queryFn: () => api.get<Page<CampaignStat>>(`/api/admin/stats/campaigns?${search({ ...period, ...params })}`),
    // 조건을 바꾸는 동안 이전 값 유지
    placeholderData: (previous) => previous,
  });

/** 전체와 채널별 성과. campaignId가 없으면 모든 캠페인 */
export const useChannelStats = (period: Period, campaignId?: number) =>
  useQuery({
    queryKey: ["stats", "channels", campaignId, period],
    queryFn: () =>
      api.get<{ total: Metrics; channels: ChannelStat[] }>(
        `/api/admin/${campaignId ? `campaigns/${campaignId}/stats` : "stats/channels"}?${search(period)}`,
      ),
    placeholderData: (previous) => previous,
  });

export const useTimeline = (period: Period, unit: Unit, campaignId?: number) =>
  useQuery({
    queryKey: ["stats", "timeline", campaignId, period, unit],
    queryFn: () => api.get<{ items: TimeStat[] }>(`/api/admin/stats/timeline?${search({ ...period, unit, campaignId })}`),
  });
