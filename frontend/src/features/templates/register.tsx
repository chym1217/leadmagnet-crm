"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Info, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { type DragEvent, type FormEvent, Fragment, useState } from "react";
import { FieldError, FormAlert, fieldErrorsOf, formMessageOf, useFieldErrors } from "@/components/admin/form-error";
import { PageHeader } from "@/components/admin/page-header";
import { Panel } from "@/components/admin/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldList } from "./field-list";
import { PreviewPanel } from "./html-preview";
import { FIELD_EXAMPLES, PROMPT, STEPS } from "./prompt";
import { type Analysis, analyzeHtml, editableTexts, registerTemplate, templateKeys } from "./templates";

const MAX_BYTES = 1024 * 1024;
const MARK = "rounded bg-warning/15 px-0.5 font-semibold text-warning";

export function TemplateRegister() {
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const analysis = useMutation({ mutationFn: analyzeHtml });

  function choose(next: File) {
    setFile(next);
    analysis.reset();
    // 서버도 다시 확인. 큰 파일을 보내고 기다리지 않도록 먼저 안내
    const error = !next.name.toLowerCase().endsWith(".html")
      ? ".html 파일만 등록할 수 있습니다."
      : next.size > MAX_BYTES
        ? "파일은 1MB까지 올릴 수 있습니다."
        : "";
    setFileError(error);
    if (!error) analysis.mutate(next);
  }

  return (
    <>
      <PageHeader title="HTML 등록" back={{ href: "/admin/templates", label: "HTML 템플릿" }} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_416px]">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <Panel>
            <h2 className="text-base font-bold">HTML 파일 올리기</h2>
            <ul className="mt-2 list-disc space-y-0.5 pl-5 text-muted-foreground">
              <li>이메일이나 연락처 중 하나는 있어야 신청을 받을 수 있습니다.</li>
              <li>색, 이미지, 배치, 입력칸은 등록한 뒤 변경할 수 없습니다.</li>
              <li>제목, 설명, 버튼 문구는 캠페인에서 수정할 수 있습니다.</li>
            </ul>
            <FileInput file={file} invalid={!!fileError || analysis.isError} onChoose={choose} />
            <div role="alert">
              <FieldError id="html-file-error">{fileError || analysis.error?.message}</FieldError>
            </div>
            {analysis.isPending && <p className="mt-3 text-sm text-muted-foreground">파일을 확인하는 중입니다.</p>}
            {file && analysis.data && <Result key={analysis.submittedAt} file={file} analysis={analysis.data} />}
          </Panel>
          <PromptPanel />
        </div>
        <PreviewPanel html={analysis.data?.previewHtml} />
      </div>
    </>
  );
}

function PromptPanel() {
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(true);

  async function copy() {
    try {
      await navigator.clipboard.writeText(PROMPT);
      setMessage("프롬프트를 복사했습니다. AI에 붙여 넣은 뒤 [ ] 안의 내용을 바꿔 주세요.");
    } catch {
      setOpen(true);
      setMessage("복사하지 못했습니다. 아래 글을 직접 선택해 복사해 주세요.");
    }
  }

  return (
    <Panel>
      <h2 className="text-base font-bold">HTML 파일이 없다면 AI로 만들기</h2>
      <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-muted-foreground">
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button onClick={copy}>프롬프트 복사</Button>
        <p role="status" className="text-[13px] text-success">
          {message}
        </p>
      </div>
      <details
        open={open}
        onToggle={(event) => setOpen(event.currentTarget.open)}
        className="group mt-3 rounded-xl bg-muted text-[13px] leading-relaxed"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-xl px-4 text-sm font-semibold hover:bg-accent [&::-webkit-details-marker]:hidden">
          프롬프트 {open ? "닫기" : "보기"}
          <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
        </summary>
        <div className="px-4 pt-1 pb-4">
          <ul className="mb-3 list-disc space-y-0.5 border-b border-input pb-3 pl-5 text-muted-foreground">
            <li>
              <mark className={MARK}>[ ]</mark> 표시한 부분만 바꾸고, 나머지는 그대로 둡니다.
            </li>
            <li>필요 없는 항목이나 요청은 그 줄을 지웁니다.</li>
            <li>제목이나 설명을 정하지 않았으면 그 줄을 지웁니다. AI가 알맞게 짓습니다.</li>
            <li>제목, 설명, 버튼 문구는 나중에 캠페인에서 수정할 수 있습니다.</li>
            <li>더 요청할 내용은 &quot;그 외 요청&quot;에 한 줄씩 적습니다.</li>
          </ul>
          <p className="whitespace-pre-wrap wrap-anywhere">
            {PROMPT.split(/(\[[^\]]+\])/).map((part, i) =>
              part.startsWith("[") ? (
                <mark key={i} className={MARK}>
                  {part}
                </mark>
              ) : (
                part
              ),
            )}
          </p>
        </div>
      </details>
      <h3 className="mt-5 font-bold">항목 적는 방법</h3>
      <p className="mt-1 text-muted-foreground">항목 이름 / 입력 형태 / 필수 여부 순서로 적습니다.</p>
      <dl className="mt-2.5 grid grid-cols-[88px_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-[13px]">
        {FIELD_EXAMPLES.map(({ type, example }) => (
          <Fragment key={type}>
            <dt className="font-semibold">{type}</dt>
            <dd className="text-muted-foreground">{example}</dd>
          </Fragment>
        ))}
      </dl>
    </Panel>
  );
}

type FileInputProps = { file: File | null; invalid: boolean; onChoose: (file: File) => void };

function FileInput({ file, invalid, onChoose }: FileInputProps) {
  const [over, setOver] = useState(false);

  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    const dropped = event.dataTransfer.files[0];
    if (dropped) onChoose(dropped);
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <input
        id="html-file"
        type="file"
        accept=".html"
        aria-invalid={invalid}
        aria-describedby="html-file-error"
        className="peer sr-only"
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          if (chosen) onChoose(chosen);
          // 같은 파일을 고쳐서 다시 선택해도 확인하도록 초기화
          event.target.value = "";
        }}
      />
      <label
        htmlFor="html-file"
        className={`mt-3.5 flex cursor-pointer items-center rounded-2xl border-2 border-dashed border-muted-foreground bg-muted peer-aria-invalid:border-destructive px-4 text-muted-foreground transition-colors peer-focus-visible:border-ring peer-focus-visible:ring-1 peer-focus-visible:ring-ring hover:border-foreground hover:bg-accent ${over ? "border-foreground bg-accent" : ""} ${file ? "justify-between gap-3 py-3" : "flex-col py-9"}`}
      >
        {file ? (
          <>
            <span className="min-w-0 truncate font-semibold text-foreground">{file.name}</span>
            <span className="text-sm font-semibold whitespace-nowrap text-foreground">다시 선택</span>
          </>
        ) : (
          <>
            <span className="mb-3 flex h-11 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground">
              <Upload className="size-4" aria-hidden />
              HTML 파일 선택
            </span>
            <span className="text-center font-medium text-foreground">파일을 여기에 끌어다 놓아도 됩니다</span>
            <span className="mt-0.5 text-[13px]">.html 파일 하나, 1MB까지</span>
          </>
        )}
      </label>
    </div>
  );
}

function Result({ file, analysis }: { file: File; analysis: Analysis }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState(analysis.suggestedName);
  const { formRef, errors, show, clear } = useFieldErrors();
  const texts = editableTexts(analysis.texts).map((text) => text.label);
  const register = useMutation({
    mutationFn: registerTemplate,
    onSuccess: (template) => {
      void queryClient.invalidateQueries({ queryKey: templateKeys.all });
      queryClient.setQueryData(templateKeys.detail(template.id), template);
      router.push(`/admin/templates/${template.id}`);
    },
    onError: (error) => show(fieldErrorsOf(error)),
  });
  const pending = register.isPending || register.isSuccess;

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    register.reset();
    if (!show({ name: !trimmed && "템플릿 이름을 입력해 주세요." })) register.mutate({ file, name: trimmed });
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate>
      <FormAlert className="mt-3.5">{formMessageOf(register.error)}</FormAlert>
      <ul className="mt-3.5 mb-4 grid gap-1.5">
        <ResultLine>입력칸 {analysis.fields.length}개를 찾았습니다. 항목과 입력 형태가 맞는지 확인해 주세요.</ResultLine>
        <li className="mb-1.5">
          <FieldList fields={analysis.fields} />
        </li>
        {texts.length > 0 ? (
          <ResultLine>캠페인마다 수정할 수 있는 문구를 찾았습니다: {texts.join(", ")}</ResultLine>
        ) : (
          <ResultLine warn>수정할 수 있는 문구가 없어 모든 캠페인에 같은 문구가 표시됩니다.</ResultLine>
        )}
        {analysis.warnings.map((warning) => (
          <ResultLine key={warning} warn>
            {warning}
          </ResultLine>
        ))}
      </ul>
      <Label htmlFor="template-name">템플릿 이름</Label>
      <Input
        id="template-name"
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          clear((key) => key === "name");
        }}
        maxLength={100}
        autoComplete="off"
        className="mt-2"
        aria-invalid={!!errors.name}
        aria-describedby="template-name-error"
      />
      <FieldError id="template-name-error">{errors.name}</FieldError>
      <Button type="submit" disabled={pending} className="mt-4 px-6">
        {pending ? "등록하는 중" : "등록"}
      </Button>
    </form>
  );
}

function ResultLine({ warn, children }: { warn?: boolean; children: React.ReactNode }) {
  const Icon = warn ? Info : Check;
  return (
    <li className={`flex gap-2 ${warn ? "text-warning" : ""}`}>
      <Icon className={`mt-0.5 size-4 flex-none ${warn ? "" : "text-success"}`} aria-hidden />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </li>
  );
}
