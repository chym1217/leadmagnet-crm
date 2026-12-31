"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SearchBox } from "@/components/admin/list";
import { Button } from "@/components/ui/button";
import { useTemplates } from "@/features/templates/templates";

const SIZE = 50;

type Props = {
  value: number | null;
  /** 고르지 않아 오류를 표시할 때 그 문구의 id */
  errorId?: string;
  onChange: (id: number) => void;
};

/** 사용 중인 HTML 템플릿 고르기 */
export function TemplatePicker({ value, errorId, onChange }: Props) {
  const [q, setQ] = useState("");
  const templates = useTemplates({ q, status: "active", page: 1, size: SIZE });

  if (templates.isError) {
    return (
      <div className="mt-4">
        <p role="alert" className="text-destructive">
          {templates.error.message}
        </p>
        <Button type="button" variant="secondary" className="mt-3" onClick={() => templates.refetch()}>
          다시 시도
        </Button>
      </div>
    );
  }
  if (!templates.data) return <p className="mt-4 text-muted-foreground">불러오는 중입니다.</p>;

  const { items, total } = templates.data;
  if (total === 0 && q === "") {
    return (
      <div className="mt-4">
        <p className="text-muted-foreground">사용할 수 있는 HTML 템플릿이 없습니다. HTML 파일을 먼저 등록해 주세요.</p>
        <Button asChild className="mt-3">
          <Link href="/admin/templates/new">
            <Plus aria-hidden />
            HTML 등록
          </Link>
        </Button>
      </div>
    );
  }
  return (
    <>
      {/* 검색 중 Enter로 바깥 폼이 제출되지 않도록 방지 */}
      <div className="mt-4" onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}>
        <SearchBox value={q} placeholder="템플릿이나 파일 이름 검색" onSearch={setQ} className="sm:w-full [&_input]:border-input" />
      </div>
      <div
        role="radiogroup"
        aria-label="HTML 템플릿"
        aria-invalid={!!errorId}
        aria-describedby={errorId}
        tabIndex={-1}
        className="mt-3 max-h-90 divide-y overflow-y-auto border-y outline-none aria-invalid:rounded-xl aria-invalid:border aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
      >
        {items.map((item) => (
          <label
            key={item.id}
            className="flex cursor-pointer items-center gap-3 px-2 py-3 hover:bg-muted has-checked:bg-muted has-focus-visible:outline-2 has-focus-visible:-outline-offset-2"
          >
            <input
              type="radio"
              name="template"
              checked={item.id === value}
              onChange={() => onChange(item.id)}
              className="size-4.5 flex-none accent-primary"
            />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold">{item.name}</span>
              <span className="block truncate text-[13px] text-muted-foreground">{item.fieldLabels.join(", ")}</span>
            </span>
          </label>
        ))}
        {items.length === 0 && <p className="py-8 text-center text-muted-foreground">검색 결과가 없습니다.</p>}
      </div>
      {total > SIZE && (
        <p className="mt-2 text-[13px] text-muted-foreground">
          최근 템플릿 {SIZE}개만 표시합니다. 찾는 템플릿이 없으면 이름으로 검색해 주세요.
        </p>
      )}
    </>
  );
}
