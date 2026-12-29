import {
  AlignLeft,
  Calendar,
  CircleDot,
  Clock,
  Hash,
  Link2,
  type LucideIcon,
  Mail,
  Phone,
  SquareCheck,
  SquareChevronDown,
  Type,
  User,
} from "lucide-react";
import { type Field, inputTypeLabel } from "./templates";

const ICONS: Record<string, LucideIcon> = {
  이메일: Mail,
  연락처: Phone,
  "긴 글": AlignLeft,
  숫자: Hash,
  날짜: Calendar,
  "날짜와 시간": Calendar,
  연월: Calendar,
  시간: Clock,
  "인터넷 주소": Link2,
  드롭다운: SquareChevronDown,
  "하나 선택": CircleDot,
  "여러 개 선택": SquareCheck,
  체크: SquareCheck,
};

/** HTML에서 찾은 입력칸의 이름, 필수 여부, 입력 형태, 선택지. 신청 폼과 같은 순서 */
export function FieldList({ fields }: { fields: Field[] }) {
  return (
    <ul aria-label="입력칸" className="divide-y divide-border border-y border-border">
      {fields.map((field) => {
        const type = inputTypeLabel(field);
        const Icon = ICONS[type] ?? (field.kind === "NAME" ? User : Type);
        return (
          <li key={field.key} className="flex gap-3 py-3">
            <span className="grid size-8 flex-none place-items-center rounded-lg bg-muted">
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="grid min-w-0 flex-1 gap-x-4 gap-y-0.5 sm:min-h-8 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:items-center">
              <p className="flex items-center gap-2">
                <span className="min-w-0 text-[15px] font-bold wrap-anywhere">{field.label}</span>
                <span
                  className={`flex-none text-xs leading-5 font-semibold ${field.required ? "rounded-md bg-primary px-1.5 text-primary-foreground" : "text-muted-foreground"}`}
                >
                  {field.required ? "필수" : "선택"}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="text-[13px] text-muted-foreground">{type}</span>
                {field.options.length > 1 && (
                  <ul aria-label="선택지" className="flex flex-wrap gap-1">
                    {field.options.map((option) => (
                      <li key={option.value} className="rounded-md bg-muted px-2 text-[13px] leading-6 wrap-anywhere">
                        {option.label}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
