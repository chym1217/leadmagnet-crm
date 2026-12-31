import { Panel } from "@/components/admin/panel";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormTexts } from "@/features/public-form/isolated-frame";

const TEXTS = [
  { key: "title", label: "제목", maxLength: 100, rows: 2 },
  { key: "description", label: "설명", maxLength: 300, rows: 3 },
  { key: "button", label: "버튼 문구", maxLength: 30, rows: 1 },
] as const;

type Props = {
  texts: FormTexts;
  original: FormTexts;
  published: boolean;
  errors: Record<string, string>;
  onChange: (texts: FormTexts) => void;
};

/** 캠페인마다 다르게 표시하는 제목, 설명, 버튼 문구 */
export function TextSettings({ texts, original, published, errors, onChange }: Props) {
  const editable = TEXTS.filter(({ key }) => original[key] !== null);

  return (
    <Panel>
      <h2 className="text-base font-bold">문구</h2>
      {editable.length === 0 ? (
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          이 HTML에는 수정할 수 있는 문구가 없습니다. 문구를 수정하려면 HTML 등록 화면의 프롬프트로 HTML을 다시 만들어 주세요.
        </p>
      ) : (
        <>
          <ul className="mt-1 mb-4 list-disc space-y-0.5 pl-5 text-[13px] text-muted-foreground">
            <li>이 캠페인의 신청 폼에만 적용됩니다.</li>
            <li>비워 두면 HTML의 원래 문구가 표시됩니다.</li>
            {published && <li>홍보하는 자료가 바뀌면 새 캠페인을 만들어 주세요.</li>}
          </ul>
          <div className="grid gap-4">
            {editable.map(({ key, label, maxLength, rows }) => {
              const error = errors[`texts.${key}`];
              const props = {
                id: `text-${key}`,
                value: texts[key] ?? "",
                maxLength,
                placeholder: original[key]?.replaceAll("\n", " "),
                "aria-invalid": !!error,
                "aria-describedby": `text-${key}-error`,
                onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...texts, [key]: event.target.value }),
              };
              return (
                <div key={key}>
                  <Label htmlFor={props.id}>{label}</Label>
                  {rows === 1 ? (
                    <Input {...props} autoComplete="off" className="mt-2" />
                  ) : (
                    <Textarea {...props} rows={rows} className="mt-2" />
                  )}
                  <p id={`text-${key}-error`} className="mt-1.5 text-[13px] text-destructive empty:hidden">
                    {error}
                  </p>
                </div>
              );
            })}
          </div>
        </>
      )}
    </Panel>
  );
}
