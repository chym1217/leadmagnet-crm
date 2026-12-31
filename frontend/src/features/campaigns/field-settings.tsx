import { FieldError } from "@/components/admin/form-error";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { inputTypeLabel } from "@/features/templates/templates";
import type { FormField } from "./campaigns";

const KINDS: { value: FormField["kind"]; label: string }[] = [
  { value: "EMAIL", label: "이메일" },
  { value: "PHONE", label: "연락처" },
  { value: "NAME", label: "이름" },
  { value: "ETC", label: "기타" },
];
/** 서버의 FormField와 같은 기준. 선택하는 칸은 이메일, 연락처, 이름으로 저장할 수 없음 */
const CHOICE_TYPES = ["select", "radio", "checkbox"];

const COLUMNS = "sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7.5rem_3.75rem]";

type Props = {
  fields: FormField[];
  kindLocked: boolean;
  /** 서버가 알려 준 항목별 오류. 키는 fields[0].label 모양 */
  errors: Record<string, string>;
  onChange: (fields: FormField[]) => void;
};

/** HTML에서 찾은 입력칸의 표시 이름, 종류, 필수 여부 */
export function FieldSettings({ fields, kindLocked, errors, onChange }: Props) {
  const change = (index: number, changes: Partial<FormField>) =>
    onChange(
      fields.map((field, i) => {
        if (i === index) return { ...field, ...changes };
        // 이메일, 연락처, 이름은 한 칸에만 지정할 수 있어 원래 칸은 기타로 변경
        return changes.kind && changes.kind !== "ETC" && field.kind === changes.kind ? { ...field, kind: "ETC" } : field;
      }),
    );

  return (
    <>
      <div className={`grid gap-x-3 pb-1.5 text-[13px] text-muted-foreground max-sm:hidden ${COLUMNS}`} aria-hidden>
        <span>표시 이름</span>
        <span>입력 형태</span>
        <span>종류</span>
      </div>
      <ul aria-label="입력칸 설정" className="divide-y border-y">
        {fields.map((field, i) => {
          const error = errors[`fields[${i}].label`];
          const type = inputTypeLabel({ ...field, kind: "ETC" });
          const options = field.options.length > 1 ? field.options.map((option) => option.label).join(", ") : "";
          return (
            <li key={field.key} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-2 ${COLUMNS}`}>
              <Input
                value={field.label}
                onChange={(event) => change(i, { label: event.target.value })}
                aria-label={`${i + 1}번째 입력칸의 표시 이름`}
                aria-invalid={!!error}
                aria-describedby={`field-${i}-error`}
                maxLength={50}
                autoComplete="off"
                className="max-sm:-order-2 max-sm:col-span-2 sm:h-9"
              />
              <div className="text-[13px] leading-snug max-sm:col-span-2 max-sm:px-1">
                <p>{type}</p>
                {options && <p className="break-words text-muted-foreground">{options}</p>}
              </div>
              <NativeSelect
                value={field.kind}
                disabled={kindLocked || CHOICE_TYPES.includes(field.inputType)}
                onChange={(event) => change(i, { kind: event.target.value as FormField["kind"] })}
                aria-label={`${field.label} 종류`}
                className="sm:[&_select]:h-9"
              >
                {KINDS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
              <label className="flex h-11 cursor-pointer items-center gap-2 font-medium sm:h-9">
                <input
                  type="checkbox"
                  checked={field.required}
                  onChange={(event) => change(i, { required: event.target.checked })}
                  aria-label={`${field.label} 필수`}
                  className="size-4.5 accent-primary"
                />
                필수
              </label>
              <FieldError id={`field-${i}-error`} className="col-span-full mt-0 max-sm:-order-1">
                {error}
              </FieldError>
            </li>
          );
        })}
      </ul>
    </>
  );
}
