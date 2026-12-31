"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { Completion } from "./completion";
import { type FrameSettings, IsolatedFrame, type SubmitFailure } from "./isolated-frame";
import type { Submission } from "./submission";
import type { FormTheme } from "./theme";

type PublicFormInfo = Omit<FrameSettings, "open"> & { consentVersion: string };
type Submitted = { alreadySubmitted: boolean; completionMessage: string; resourceUrl: string | null };

/** 배포 링크로 들어온 방문자의 신청 화면 */
export function PublicForm({ code }: { code: string }) {
  const path = `/api/public/forms/${encodeURIComponent(code)}`;
  const info = useQuery({
    queryKey: ["public-form", code],
    queryFn: () => api.get<PublicFormInfo>(path),
    // 작성하는 동안 문구가 바뀌지 않도록 화면을 열 때만 조회
    staleTime: Infinity,
  });
  const [theme, setTheme] = useState<FormTheme | null>(null);
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  const settings = useMemo(() => info.data && { ...info.data, open: true }, [info.data]);

  // 방문 기록에 실패해도 신청할 수 있어 오류는 표시하지 않음
  const available = info.isSuccess;
  useEffect(() => {
    if (available) void api.post(`${path}/visits`).catch(() => {});
  }, [available, path]);

  const submit = useMutation({
    mutationFn: (submission: Submission) =>
      api.post<Submitted>(`${path}/submissions`, { ...submission, consentVersion: info.data?.consentVersion }),
    onError: async (error) => {
      const { code: reason, fieldErrors } = error instanceof ApiError ? error : { code: "", fieldErrors: {} };
      // 바뀐 동의 문구를 먼저 표시하고 다시 동의받음
      if (reason === "CONSENT_CHANGED") await info.refetch();
      setFailure({ message: error.message, fieldErrors, resetConsent: reason === "CONSENT_CHANGED" });
    },
  });

  if (submit.data) {
    const { alreadySubmitted, completionMessage, resourceUrl } = submit.data;
    return (
      <main className="h-dvh overflow-y-auto">
        <Completion message={completionMessage} resourceUrl={resourceUrl} already={alreadySubmitted} theme={theme} focus />
      </main>
    );
  }
  if (info.isError && !info.data) {
    // 한글이나 특수문자가 섞인 주소는 서버가 400으로 거절
    const closed = info.error instanceof ApiError && [400, 404].includes(info.error.status);
    return (
      <main className="grid min-h-dvh place-content-center justify-items-center bg-card px-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight">{closed ? "지금은 신청할 수 없습니다" : "신청 폼을 불러오지 못했습니다"}</h1>
        <p className="mt-2 text-muted-foreground">
          {closed ? (
            <>
              신청이 마감되었거나 링크가 올바르지 않습니다.
              <br />
              안내받은 링크를 다시 확인해 주세요.
            </>
          ) : (
            info.error.message
          )}
        </p>
        {!closed && (
          <Button className="mt-6" disabled={info.isFetching} onClick={() => info.refetch()}>
            다시 시도
          </Button>
        )}
      </main>
    );
  }
  if (!settings) return <p className="grid min-h-dvh place-content-center bg-card text-muted-foreground">불러오는 중입니다.</p>;

  return (
    <main className="h-dvh bg-card">
      <IsolatedFrame
        title="신청 폼"
        src={`${path}/html`}
        settings={settings}
        failure={failure}
        onTheme={setTheme}
        // 등록한 HTML이 메시지를 반복해서 보내도 한 번씩만 신청
        onSubmit={(submission) => !submit.isPending && submit.mutate(submission)}
      />
    </main>
  );
}
