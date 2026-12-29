import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { completionColors, type FormTheme } from "./theme";

type Props = {
  message: string;
  resourceUrl: string | null;
  /** 신청 폼의 색. 읽지 못했으면 기본 색 사용 */
  theme?: FormTheme | null;
  /** 같은 이메일이나 연락처로 이미 신청한 경우 */
  already?: boolean;
  /** 신청 폼에서 바뀐 화면을 화면 낭독기가 읽도록 제목으로 초점 이동 */
  focus?: boolean;
};

const focusOnMount = (heading: HTMLHeadingElement | null) => heading?.focus();

/** 신청을 마친 방문자에게 표시하는 화면. 색만 신청 폼을 따르고 내용은 시스템이 표시 */
export function Completion({ message, resourceUrl, theme, already, focus }: Props) {
  // 관리자가 입력하는 중의 값도 표시하므로 웹 주소만 링크로 사용
  const url = resourceUrl && /^https?:\/\//i.test(resourceUrl.trim()) ? resourceUrl.trim() : null;
  const colors = theme ? completionColors(theme) : null;
  return (
    <div style={colors?.page} className="grid min-h-full place-items-center bg-card px-4 py-12">
      <section style={colors?.card} aria-label="신청 완료" className="grid w-full max-w-md justify-items-center rounded-2xl px-5 py-10 text-center">
        <span style={colors?.button} className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-8" strokeWidth={3} aria-hidden />
        </span>
        <h2 ref={focus ? focusOnMount : undefined} tabIndex={-1} className="mt-5 text-xl font-bold outline-none">
          {already ? "이미 신청하셨습니다" : "신청이 완료되었습니다"}
        </h2>
        <p className="mt-2 text-[15px] whitespace-pre-line wrap-anywhere">{already ? "같은 이메일이나 연락처로 받은 신청이 있습니다." : message}</p>
        {url && (
          <Button asChild className="mt-6 px-8 hover:opacity-90" style={colors?.button}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              자료 받기
            </a>
          </Button>
        )}
      </section>
    </div>
  );
}
