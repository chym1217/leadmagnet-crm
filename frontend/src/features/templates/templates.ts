import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type Field = {
  key: string;
  label: string;
  kind: "NAME" | "EMAIL" | "PHONE" | "ETC";
  inputType: string;
  options: { value: string; label: string }[];
  required: boolean;
};
export type Texts = { title: string | null; description: string | null; button: string | null };
export type Analysis = {
  fileName: string;
  suggestedName: string;
  fields: Field[];
  texts: Texts;
  warnings: string[];
  previewHtml: string;
};
export type Template = { id: number; name: string; fileName: string; active: boolean; fields: Field[]; texts: Texts; createdAt: string };
export type TemplateItem = {
  id: number;
  name: string;
  fileName: string;
  active: boolean;
  fieldLabels: string[];
  campaignCount: number;
  createdAt: string;
};
export type Page<T> = { items: T[]; page: number; size: number; total: number };

const PATH = "/api/admin/templates";
export const templateKeys = { all: ["templates"], detail: (id: number) => ["templates", "detail", id] };

type ListParams = { q: string; status: string; page: number; size: number };

export const useTemplates = (params: ListParams) =>
  useQuery({
    queryKey: ["templates", "list", params],
    queryFn: () => {
      const query = new URLSearchParams({ q: params.q, page: String(params.page), size: String(params.size) });
      if (params.status) query.set("active", String(params.status === "active"));
      return api.get<Page<TemplateItem>>(`${PATH}?${query}`);
    },
    // 페이지를 넘기는 동안 이전 목록 유지
    placeholderData: (previous) => previous,
  });

export const useTemplate = (id: number) =>
  useQuery({ queryKey: templateKeys.detail(id), queryFn: () => api.get<Template>(`${PATH}/${id}`) });

function upload(file: File, name?: string) {
  const body = new FormData();
  body.set("file", file);
  if (name !== undefined) body.set("name", name);
  return body;
}

export const analyzeHtml = (file: File) => api.post<Analysis>(`${PATH}/analyze`, upload(file));
export const registerTemplate = ({ file, name }: { file: File; name: string }) => api.post<Template>(PATH, upload(file, name));
export const changeActive = ({ id, active }: { id: number; active: boolean }) => api.patch<Template>(`${PATH}/${id}`, { active });
export const deleteTemplate = (id: number) => api.delete(`${PATH}/${id}`);
export const previewUrl = (id: number) => `${PATH}/${id}/preview`;

/** 캠페인 설정을 적용할 수 있는 미리보기 */
export const formPreviewUrl = (id: number) => `${previewUrl(id)}?form=true`;

const TEXT_LABELS = { title: "제목", description: "설명", button: "버튼 문구" };

/** 캠페인마다 바꿀 수 있는 문구의 이름과 내용 */
export const editableTexts = (texts: Texts) =>
  (Object.keys(TEXT_LABELS) as (keyof Texts)[]).flatMap((key) => {
    const value = texts[key];
    return value === null ? [] : [{ label: TEXT_LABELS[key], value }];
  });

const INPUT_TYPES: Record<string, string> = {
  email: "이메일",
  tel: "연락처",
  textarea: "긴 글",
  number: "숫자",
  range: "숫자",
  date: "날짜",
  time: "시간",
  "datetime-local": "날짜와 시간",
  month: "연월",
  url: "인터넷 주소",
  select: "드롭다운",
  radio: "하나 선택",
  checkbox: "여러 개 선택",
};

/** 운영자가 읽는 입력 형태의 이름 */
export function inputTypeLabel({ kind, inputType, options }: Field) {
  if (kind === "EMAIL") return INPUT_TYPES.email;
  if (kind === "PHONE") return INPUT_TYPES.tel;
  if (inputType === "checkbox" && options.length === 1) return "체크";
  return INPUT_TYPES[inputType] ?? "글자";
}
