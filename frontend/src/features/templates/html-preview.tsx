"use client";

import { Maximize2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Filter } from "@/components/admin/list";
import { Panel } from "@/components/admin/panel";
import { Button } from "@/components/ui/button";

/** 저장한 템플릿은 src, 등록하기 전의 파일은 html */
type Source = { src?: string; html?: string };

const WIDTHS = [
  { value: "pc", label: "PC" },
  { value: "phone", label: "휴대폰" },
];

/** 신청 폼 미리보기. 폭이 좁아 휴대폰 크기로 표시하고, PC 크기는 크게 보기에서 확인 */
export function PreviewPanel({ src, html }: Source) {
  const [open, setOpen] = useState(false);
  const ready = !!(src || html);

  return (
    <Panel className="lg:sticky lg:top-4">
      <div className="mb-3 flex min-h-10 items-center justify-between gap-2">
        <h2 className="text-base font-bold">미리보기</h2>
        {ready && (
          <Button variant="secondary" onClick={() => setOpen(true)}>
            <Maximize2 aria-hidden />
            크게 보기
          </Button>
        )}
      </div>
      <div className="mx-auto h-160 max-h-[calc(100dvh-140px)] min-h-100 max-w-94 overflow-hidden rounded-[28px] border-8 border-primary bg-card">
        {ready ? (
          <IsolatedFrame title="신청 폼 미리보기" src={src} html={html} />
        ) : (
          <p className="grid h-full place-content-center px-6 text-center text-muted-foreground">
            파일을 올리면
            <br />
            미리보기가 표시됩니다.
          </p>
        )}
      </div>
      {open && <LargePreview src={src} html={html} onClose={() => setOpen(false)} />}
    </Panel>
  );
}

function LargePreview({ src, html, onClose }: Source & { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [width, setWidth] = useState("pc");

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label="신청 폼 크게 보기"
      className="m-auto h-[calc(100dvh-32px)] max-h-none w-[calc(100vw-32px)] max-w-none overflow-hidden rounded-2xl bg-card text-sm text-foreground backdrop:bg-black/50 open:flex open:flex-col"
    >
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
        {/* 휴대폰에서는 두 크기가 같아 숨김 */}
        <div className="max-sm:invisible">
          <Filter label="화면 크기" value={width} options={WIDTHS} onChange={setWidth} />
        </div>
        <Button variant="secondary" onClick={() => ref.current?.close()}>
          <X aria-hidden />
          닫기
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 justify-center bg-muted">
        <div className={`h-full w-full bg-card ${width === "phone" ? "max-w-97.5" : ""}`}>
          <IsolatedFrame title="신청 폼 크게 보기" src={src} html={html} />
        </div>
      </div>
    </dialog>
  );
}

/**
 * 등록한 HTML을 표시하는 유일한 iframe.
 * allow-same-origin을 넣으면 등록한 HTML이 관리자 쿠키와 API에 접근할 수 있으므로 추가 금지
 * allow-forms를 넣으면 신청 버튼을 눌렀을 때 미리보기가 브라우저의 차단 안내로 바뀌므로 추가 금지
 */
function IsolatedFrame({ title, src, html }: Source & { title: string }) {
  return <iframe title={title} sandbox="allow-scripts" referrerPolicy="no-referrer" src={src} srcDoc={html} className="size-full" />;
}
