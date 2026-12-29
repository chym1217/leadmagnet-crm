import { Logo } from "@/components/logo";

export default function HomePage() {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center bg-card px-6 text-center">
      <Logo className="size-14" />
      <h1 className="mt-6 text-2xl font-bold tracking-tight">신청 링크로 접속해 주세요</h1>
      <p className="mt-2 text-muted-foreground">
        이 주소에는 표시할 내용이 없습니다.
        <br />
        안내받은 신청 링크를 다시 확인해 주세요.
      </p>
    </main>
  );
}
