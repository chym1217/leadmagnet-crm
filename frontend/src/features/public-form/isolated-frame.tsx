"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { readSubmission, type Submission } from "./submission";
import { type FormTheme, readTheme } from "./theme";

/** 캠페인에서 바꾼 문구. null이면 HTML의 원래 문구 */
export type FormTexts = Record<"title" | "description" | "button", string | null>;
/** 캠페인마다 다른 표시 내용. 서버의 form-runtime.js가 받아 적용 */
export type FrameSettings = {
  fields: { key: string; label: string; originalLabel: string; kind: "EMAIL" | "PHONE" | "NAME" | "ETC"; required: boolean }[];
  texts: FormTexts;
  purpose: string;
  retention: string;
  marketing: boolean;
  /** 신청을 받는 화면인지 여부. 미리보기에서는 신청 버튼을 눌러도 아무 일도 하지 않음 */
  open?: boolean;
};
/** 신청하지 못한 이유. 폼 안에 표시하고 신청 버튼을 다시 활성화 */
export type SubmitFailure = { message: string; fieldErrors: Record<string, string>; resetConsent?: boolean };

/** 저장한 HTML은 src, 등록하기 전의 파일은 html */
type Props = {
  title: string;
  src?: string;
  html?: string;
  settings?: FrameSettings;
  failure?: SubmitFailure | null;
  onTheme?: (theme: FormTheme) => void;
  onSubmit?: (submission: Submission) => void;
};

/**
 * 등록한 HTML을 표시하는 유일한 iframe. 관리자 미리보기와 공개 폼이 함께 사용
 * allow-same-origin을 넣으면 등록한 HTML이 관리자 쿠키와 API에 접근할 수 있으므로 추가 금지
 * allow-forms를 넣으면 신청 버튼을 눌렀을 때 화면이 브라우저의 차단 안내로 바뀌므로 추가 금지
 */
export function IsolatedFrame({ title, src, html, settings, failure, onTheme, onSubmit }: Props) {
  const ref = useRef<HTMLIFrameElement>(null);

  // 격리된 iframe은 origin이 없어 대상을 *로 지정. 비밀이 아닌 화면 설정과 안내 문구만 전달
  const post = (message: object) => ref.current?.contentWindow?.postMessage(message, "*");
  const sendSettings = () => {
    if (settings) post({ type: "leadmagnet:settings", ...settings });
  };
  const settingsChanged = useEffectEvent(sendSettings);
  const failed = useEffectEvent((value: SubmitFailure) => post({ type: "leadmagnet:failure", ...value }));
  const receive = useEffectEvent((event: MessageEvent) => {
    // 격리된 iframe의 origin은 항상 "null"이므로 보낸 창을 확인
    if (event.source !== ref.current?.contentWindow) return;
    const theme = onTheme && readTheme(event.data);
    if (theme) onTheme(theme);
    const submission = onSubmit && readSubmission(event.data);
    if (submission) onSubmit(submission);
  });

  useEffect(() => settingsChanged(), [settings]);
  useEffect(() => {
    if (failure) failed(failure);
  }, [failure]);
  useEffect(() => {
    const listener = (event: MessageEvent) => receive(event);
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, []);

  return (
    <iframe
      ref={ref}
      title={title}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      src={src}
      srcDoc={html}
      onLoad={sendSettings}
      className="block size-full"
    />
  );
}
