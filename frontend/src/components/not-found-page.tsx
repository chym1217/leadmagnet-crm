import { Logo } from "@/components/logo";

/** 없는 주소의 안내. 관리자 화면에서만 이동 버튼을 넣어, 방문자에게는 관리자 주소를 알리지 않음 */
export function NotFoundPage({ children }: { children?: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center bg-card px-6 text-center">
      <Logo className="size-14" />
      <h1 className="mt-6 text-2xl font-bold tracking-tight">페이지를 찾을 수 없습니다</h1>
      <p className="mt-2 text-muted-foreground">주소를 확인해 주세요.</p>
      {children}
    </main>
  );
}
