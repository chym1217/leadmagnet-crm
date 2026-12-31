import { useQuery } from "@tanstack/react-query";
import type { FormTexts } from "@/features/public-form/isolated-frame";
import type { Field, Page } from "@/features/templates/templates";
import { api } from "@/lib/api";
import type { Channel } from "./channels";

export type FormStatus = "DRAFT" | "OPEN" | "CLOSED";
export type CampaignItem = {
  id: number;
  name: string;
  status: FormStatus;
  templateName: string;
  channels: Channel[];
  leadCount: number;
  createdAt: string;
};
export type Campaign = { id: number; name: string; status: FormStatus; templateId: number; templateName: string; leadCount: number; createdAt: string };
/** originalLabel은 HTML에 적힌 이름 */
export type FormField = Field & { originalLabel: string };
export type FormSettings = {
  fields: FormField[];
  texts: FormTexts;
  completionMessage: string;
  resourceUrl: string | null;
  privacyPurpose: string;
  retentionMonths: number;
  marketingEnabled: boolean;
};
/** published가 true면 HTML과 입력칸 종류를 바꿀 수 없음. originalTexts가 null인 문구는 HTML에 표시가 없어 바꿀 수 없음 */
export type CampaignForm = FormSettings & { originalTexts: FormTexts; status: FormStatus; published: boolean; templateId: number; templateName: string };
export type Link = { channel: Channel; code: string; path: string; createdAt: string };

const PATH = "/api/admin/campaigns";
export const campaignKeys = {
  lists: ["campaigns", "list"],
  detail: (id: number) => ["campaigns", "detail", id],
  form: (id: number) => ["campaigns", "form", id],
  links: (id: number) => ["campaigns", "links", id],
};

type ListParams = { q?: string; status?: string; templateId?: number; page: number; size: number };

export const useCampaigns = (params: ListParams) =>
  useQuery({
    queryKey: [...campaignKeys.lists, params],
    queryFn: () => {
      const query = new URLSearchParams({ q: params.q ?? "", page: String(params.page), size: String(params.size) });
      if (params.status) query.set("status", params.status);
      if (params.templateId) query.set("templateId", String(params.templateId));
      return api.get<Page<CampaignItem>>(`${PATH}?${query}`);
    },
    // 페이지를 넘기는 동안 이전 목록 유지
    placeholderData: (previous) => previous,
  });

export const useCampaign = (id: number) =>
  useQuery({ queryKey: campaignKeys.detail(id), queryFn: () => api.get<Campaign>(`${PATH}/${id}`) });

export const useCampaignForm = (id: number) =>
  useQuery({
    queryKey: campaignKeys.form(id),
    queryFn: () => api.get<CampaignForm>(`${PATH}/${id}/form`),
    // 작성하는 동안 기준이 바뀌지 않도록 화면을 열 때만 조회
    gcTime: 0,
    staleTime: Infinity,
  });

export const useLinks = (id: number) =>
  useQuery({ queryKey: campaignKeys.links(id), queryFn: () => api.get<Link[]>(`${PATH}/${id}/links`) });

export const createCampaign = (body: { name: string; templateId: number | null }) => api.post<Campaign>(PATH, body);
export const renameCampaign = (id: number, name: string) => api.patch<Campaign>(`${PATH}/${id}`, { name });
export const deleteCampaign = (id: number) => api.delete(`${PATH}/${id}`);
export const changeTemplate = (id: number, templateId: number) => api.put<CampaignForm>(`${PATH}/${id}/template`, { templateId });
export const changeStatus = (id: number, status: FormStatus) => api.patch<CampaignForm>(`${PATH}/${id}/form/status`, { status });
export const createLink = (id: number, channel: Channel) => api.post<Link>(`${PATH}/${id}/links`, { channel });
export const saveForm = (id: number, { fields, ...settings }: FormSettings) =>
  api.put<CampaignForm>(`${PATH}/${id}/form`, {
    ...settings,
    fields: fields.map(({ key, label, kind, required }) => ({ key, label, kind, required })),
  });
