"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Dialog } from "@/components/admin/dialog";
import { FieldError, FormAlert, fieldErrorsOf, formMessageOf, useFieldErrors } from "@/components/admin/form-error";
import { Notice, Panel } from "@/components/admin/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Completion } from "@/features/public-form/completion";
import type { FormTexts, FrameSettings } from "@/features/public-form/isolated-frame";
import { PreviewPanel } from "@/features/templates/html-preview";
import { formPreviewUrl, templateKeys } from "@/features/templates/templates";
import { useUnsavedWarning } from "@/lib/use-unsaved-warning";
import {
  type CampaignForm,
  campaignKeys,
  changeStatus,
  changeTemplate,
  type FormSettings,
  type FormStatus,
  saveForm,
  useCampaignForm,
} from "./campaigns";
import { FieldSettings } from "./field-settings";
import { TemplatePicker } from "./template-picker";
import { TextSettings } from "./text-settings";

const RETENTIONS = [
  { value: 6, label: "6개월" },
  { value: 12, label: "1년" },
  { value: 36, label: "3년" },
];

const STATUS_TEXT: Record<FormStatus, string> = {
  DRAFT: "공개하면 신청을 받기 시작합니다.",
  OPEN: "신청을 받고 있습니다.",
  CLOSED: "신청을 받지 않고 있습니다.",
};

/** 비어 있거나 원래 문구와 같으면 바꾸지 않은 것으로 처리 */
const changedTexts = (texts: FormTexts, original: FormTexts): FormTexts => {
  const changed = (key: keyof FormTexts) => (texts[key]?.trim() && texts[key] !== original[key] ? texts[key].trim() : null);
  return { title: changed("title"), description: changed("description"), button: changed("button") };
};

/** 저장하기 전의 내용을 미리보기에 전달 */
const toPreview = (draft: FormSettings, original: FormTexts): FrameSettings => ({
  texts: changedTexts(draft.texts, original),
  fields: draft.fields.map(({ key, label, originalLabel, kind, required }) => ({ key, label: label.trim() || originalLabel, originalLabel, kind, required })),
  purpose: draft.privacyPurpose,
  retention: RETENTIONS.find(({ value }) => value === draft.retentionMonths)?.label ?? "",
  marketing: draft.marketingEnabled,
});

const toDraft = (form: CampaignForm): FormSettings => ({
  fields: form.fields,
  // 원래 문구에서 고칠 수 있도록 채워서 시작
  texts: {
    title: form.texts.title ?? form.originalTexts.title,
    description: form.texts.description ?? form.originalTexts.description,
    button: form.texts.button ?? form.originalTexts.button,
  },
  completionMessage: form.completionMessage,
  resourceUrl: form.resourceUrl ?? "",
  privacyPurpose: form.privacyPurpose,
  retentionMonths: form.retentionMonths,
  marketingEnabled: form.marketingEnabled,
});

export function CampaignFormTab({ id }: { id: number }) {
  const form = useCampaignForm(id);

  if (form.isError) {
    return (
      <Panel>
        <Notice title="신청 폼을 불러오지 못했습니다">
          <p>{form.error.message}</p>
          <Button variant="secondary" className="mt-4" onClick={() => form.refetch()}>
            다시 시도
          </Button>
        </Notice>
      </Panel>
    );
  }
  if (!form.data) return <p className="py-14 text-center text-muted-foreground">불러오는 중입니다.</p>;
  // HTML을 바꾸면 입력칸이 달라지므로 새로 시작
  return <Editor key={form.data.templateId} id={id} form={form.data} />;
}

/** 서버가 알려 준 항목 이름(fields[0].label)의 값 */
const valueAt = (settings: FormSettings, key: string) =>
  key.split(/[.[\]]+/).reduce<unknown>((value, name) => (value as Record<string, unknown> | null)?.[name], settings);

function Editor({ id, form }: { id: number; form: CampaignForm }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() => toDraft(form));
  const [dialog, setDialog] = useState<"publish" | "template" | null>(null);
  /** 다른 창에서 상태를 바꾸면 지난 안내가 맞지 않으므로 그때의 상태와 함께 저장 */
  const [message, setMessage] = useState<{ text: string; status: FormStatus } | null>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(form));
  const hasContact = draft.fields.some((field) => field.required && (field.kind === "EMAIL" || field.kind === "PHONE"));
  useUnsavedWarning(dirty);

  function applied(updated: CampaignForm) {
    queryClient.setQueryData(campaignKeys.form(id), updated);
    void queryClient.invalidateQueries({ queryKey: campaignKeys.detail(id) });
    void queryClient.invalidateQueries({ queryKey: campaignKeys.lists });
  }

  const save = useMutation({
    mutationFn: (settings: FormSettings) => saveForm(id, settings),
    onSuccess: (updated) => {
      applied(updated);
      setDraft(toDraft(updated));
      setMessage({ text: "저장했습니다.", status: updated.status });
    },
    onError: (error) => show(fieldErrorsOf(error)),
  });
  const status = useMutation({
    mutationFn: (next: FormStatus) => changeStatus(id, next),
    onSuccess: (updated) => {
      applied(updated);
      setMessage({ text: updated.status === "OPEN" ? "신청을 받기 시작했습니다." : "신청 받기를 중지했습니다.", status: updated.status });
    },
    onSettled: () => setDialog(null),
  });
  const pending = save.isPending || status.isPending;
  const { formRef, errors: fieldErrors, show, clear } = useFieldErrors(pending);

  function change(changes: Partial<FormSettings>) {
    const next = { ...draft, ...changes };
    setMessage(null);
    save.reset();
    status.reset();
    setDraft(next);
    clear((key) => valueAt(draft, key) !== valueAt(next, key));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    status.reset();
    show({});
    save.mutate({ ...draft, texts: changedTexts(draft.texts, form.originalTexts) });
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_416px]">
      <form ref={formRef} onSubmit={submit} noValidate className="min-w-0">
        <fieldset disabled={pending} className="grid min-w-0 grid-cols-1 gap-4">
          <FormAlert>{formMessageOf(save.error ?? status.error)}</FormAlert>
          <Panel className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold wrap-anywhere">{form.templateName}</h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {form.published ? "공개한 뒤에는 템플릿을 변경할 수 없습니다." : "공개하기 전까지 다른 템플릿으로 변경할 수 있습니다."}
              </p>
            </div>
            {!form.published && (
              <Button type="button" variant="secondary" disabled={dirty} onClick={() => setDialog("template")}>
                템플릿 변경
              </Button>
            )}
          </Panel>
          <TextSettings
            texts={draft.texts}
            original={form.originalTexts}
            published={form.published}
            errors={fieldErrors}
            onChange={(texts) => change({ texts })}
          />
          <Panel>
            <h2 className="text-base font-bold">
              입력칸 <span className="text-muted-foreground">{draft.fields.length}</span>
            </h2>
            <ul className="mt-1 mb-3 list-disc space-y-0.5 pl-5 text-[13px] text-muted-foreground">
              <li>이메일이나 연락처 중 하나는 필수로 선택해야 합니다.</li>
              <li>표시 이름은 신청 폼과 신청자 명단에 나옵니다.</li>
              <li>종류가 이메일, 연락처, 이름인 칸은 각각 하나만 둘 수 있습니다.</li>
              {form.published && <li>공개한 뒤에는 종류를 변경할 수 없습니다.</li>}
            </ul>
            <FieldSettings
              fields={draft.fields}
              kindLocked={form.published}
              errors={fieldErrors}
              onChange={(fields) => change({ fields })}
            />
            {!hasContact && (
              <FieldError className="mt-3">이메일이나 연락처 중 하나를 필수로 선택해야 신청을 받을 수 있습니다.</FieldError>
            )}
          </Panel>
          <Panel>
            <h2 className="text-base font-bold">개인정보 안내</h2>
            <p className="mt-0.5 mb-4 text-[13px] text-muted-foreground">
              신청 버튼 위에 동의 칸과 함께 표시됩니다. 수집 항목은 입력칸에 맞춰 자동으로 채워집니다.
            </p>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
              <TextField
                id="privacy-purpose"
                label="수집 목적"
                value={draft.privacyPurpose}
                maxLength={200}
                error={fieldErrors.privacyPurpose}
                onChange={(privacyPurpose) => change({ privacyPurpose })}
              />
              <div>
                <Label htmlFor="retention">보유 기간</Label>
                <NativeSelect
                  id="retention"
                  className="mt-2"
                  value={draft.retentionMonths}
                  onChange={(event) => change({ retentionMonths: Number(event.target.value) })}
                >
                  {RETENTIONS.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <label className="mt-4 flex cursor-pointer gap-3 border-t pt-4">
              <input
                type="checkbox"
                checked={draft.marketingEnabled}
                onChange={(event) => change({ marketingEnabled: event.target.checked })}
                className="mt-0.5 size-4.5 flex-none accent-primary"
              />
              <span>
                <span className="font-semibold">광고 수신 동의 받기</span>
                <span className="mt-0.5 block text-[13px] text-muted-foreground">
                  광고 메일이나 문자를 보내려면 필요합니다. 동의하지 않은 방문자도 신청할 수 있습니다.
                </span>
              </span>
            </label>
          </Panel>
          <Panel className="grid gap-4">
            <div>
              <h2 className="text-base font-bold">신청 완료 화면</h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">신청을 마친 방문자에게 표시됩니다.</p>
            </div>
            <TextField
              id="completion-message"
              label="완료 문구"
              rows={3}
              value={draft.completionMessage}
              maxLength={300}
              error={fieldErrors.completionMessage}
              onChange={(completionMessage) => change({ completionMessage })}
            />
            <TextField
              id="resource-url"
              label="자료 링크 (선택)"
              hint="입력하면 완료 화면에 '자료 받기' 버튼이 표시됩니다."
              value={draft.resourceUrl ?? ""}
              maxLength={1000}
              inputMode="url"
              placeholder="https://"
              error={fieldErrors.resourceUrl}
              onChange={(resourceUrl) => change({ resourceUrl })}
            />
          </Panel>
          <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-input bg-card p-3 shadow-lg sm:pl-5">
            <p role="status" className="min-w-0 flex-1 font-medium max-sm:basis-full">
              {dirty ? (
                form.status === "OPEN" ? "저장하지 않은 내용이 있습니다." : "저장한 뒤 공개할 수 있습니다."
              ) : message?.status === form.status ? (
                <span className="text-success">{message.text}</span>
              ) : (
                <span className="text-muted-foreground">{STATUS_TEXT[form.status]}</span>
              )}
            </p>
            {form.status === "OPEN" ? (
              <Button type="button" variant="secondary" className="max-sm:flex-1" onClick={() => status.mutate("CLOSED")}>
                신청 받기 중지
              </Button>
            ) : (
              <Button
                type="button"
                variant={dirty ? "secondary" : "default"}
                disabled={dirty || !hasContact}
                className="max-sm:flex-1"
                onClick={() => (form.published ? status.mutate("OPEN") : setDialog("publish"))}
              >
                {form.published ? "다시 공개" : "공개하기"}
              </Button>
            )}
            <Button type="submit" variant={dirty ? "default" : "secondary"} disabled={!dirty} className="px-6 max-sm:flex-1">
              {save.isPending ? "저장하는 중" : "저장"}
            </Button>
          </div>
        </fieldset>
      </form>
      <PreviewPanel
        src={formPreviewUrl(form.templateId)}
        settings={toPreview(draft, form.originalTexts)}
        completion={(theme) => <Completion message={draft.completionMessage} resourceUrl={draft.resourceUrl} theme={theme} />}
      />
      {dialog === "publish" && (
        <Dialog title="신청 폼을 공개할까요?" onClose={() => setDialog(null)}>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
            <li>공개하면 템플릿과 입력칸의 종류를 변경할 수 없습니다.</li>
            <li>문구, 표시 이름, 개인정보 안내, 완료 화면은 공개한 뒤에도 수정할 수 있습니다.</li>
          </ul>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDialog(null)}>
              취소
            </Button>
            <Button disabled={status.isPending} onClick={() => status.mutate("OPEN")}>
              {status.isPending ? "공개하는 중" : "공개하기"}
            </Button>
          </div>
        </Dialog>
      )}
      {dialog === "template" && <TemplateDialog id={id} current={form.templateId} onChanged={applied} onClose={() => setDialog(null)} />}
    </div>
  );
}

type TemplateDialogProps = { id: number; current: number; onChanged: (form: CampaignForm) => void; onClose: () => void };

function TemplateDialog({ id, current, onChanged, onClose }: TemplateDialogProps) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState(current);
  const swap = useMutation({
    mutationFn: () => changeTemplate(id, selected),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: templateKeys.all });
      onClose();
      onChanged(updated);
    },
  });

  return (
    <Dialog title="템플릿 변경" onClose={onClose} className="max-w-140">
      <FormAlert className="mt-3">{swap.error?.message}</FormAlert>
      <p className="mt-1 text-muted-foreground">
        입력칸 설정은 새 템플릿에 맞춰 다시 만들어집니다. 바꾼 문구, 개인정보 안내, 완료 화면 설정은 그대로 유지됩니다.
      </p>
      <TemplatePicker value={selected} onChange={setSelected} />
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          취소
        </Button>
        <Button disabled={selected === current || swap.isPending} onClick={() => swap.mutate()}>
          {swap.isPending ? "변경하는 중" : "변경"}
        </Button>
      </div>
    </Dialog>
  );
}

type TextFieldProps = Omit<React.ComponentProps<"input">, "onChange"> & {
  id: string;
  label: string;
  /** 지정하면 여러 줄 입력. Enter는 줄바꿈이고 저장하지 않음 */
  rows?: number;
  hint?: string;
  error?: string;
  onChange: (value: string) => void;
};

function TextField({ id, label, rows, hint, error, onChange, value, maxLength, ...props }: TextFieldProps) {
  const shared = {
    id,
    value,
    maxLength,
    className: "mt-2",
    "aria-invalid": !!error,
    "aria-describedby": `${id}-note`,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
  };
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      {rows ? <Textarea {...shared} rows={rows} /> : <Input {...shared} autoComplete="off" {...props} />}
      {error ? (
        <FieldError id={`${id}-note`}>{error}</FieldError>
      ) : (
        <p id={`${id}-note`} className="mt-1.5 text-[13px] text-muted-foreground empty:hidden">
          {hint}
        </p>
      )}
    </div>
  );
}
