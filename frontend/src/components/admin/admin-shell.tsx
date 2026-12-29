"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { logout, useMe } from "@/features/auth/auth";
import { ApiError } from "@/lib/api";

const MENUS = [
  { href: "/admin/campaigns", label: "캠페인" },
  { href: "/admin/templates", label: "HTML 템플릿" },
  { href: "/admin/stats", label: "통계" },
];

/** 관리자 공통 틀. 로그인을 확인하기 전에는 내용을 표시하지 않음. 실제 권한 검사는 서버가 담당 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const me = useMe();
  const signedOut = me.error instanceof ApiError && me.error.status === 401;

  useEffect(() => {
    if (signedOut) router.replace("/admin/login");
  }, [signedOut, router]);

  const signOut = useMutation({
    mutationFn: logout,
    // 다음 사람이 이전 데이터를 볼 수 없도록 화면을 새로 불러옴
    onSuccess: () => {
      queryClient.clear();
      window.location.replace("/admin/login");
    },
  });

  if (me.isError && !signedOut) {
    return (
      <main className="grid min-h-dvh place-content-center justify-items-center gap-5 px-6 text-center">
        <p>{me.error.message}</p>
        <Button onClick={() => me.refetch()}>다시 시도</Button>
      </main>
    );
  }
  if (!me.data || signedOut) return null;

  return (
    <>
      <header className="bg-card">
        <div className="mx-auto flex max-w-300 flex-wrap items-center gap-x-9 px-4 sm:h-16 sm:flex-nowrap sm:px-6">
          <Link href="/admin/campaigns" className="flex h-12 items-center gap-2.5 text-base font-bold whitespace-nowrap">
            <Logo className="size-7" />
            리드마그넷 CRM
          </Link>
          <nav aria-label="주 메뉴" className="order-3 -mx-3.5 flex h-12 w-full gap-1 sm:order-none sm:mx-0 sm:h-full sm:w-auto">
            {MENUS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname.startsWith(href) ? "page" : undefined}
                className="relative flex items-center px-3.5 font-medium whitespace-nowrap text-muted-foreground after:absolute after:inset-x-3.5 after:bottom-0 after:h-0.75 after:rounded-t hover:text-foreground aria-[current=page]:font-bold aria-[current=page]:text-foreground aria-[current=page]:after:bg-primary"
              >
                {label}
              </Link>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => signOut.mutate()}
            disabled={signOut.isPending}
            className="ml-auto h-11 cursor-pointer text-sm whitespace-nowrap text-muted-foreground hover:text-foreground"
          >
            로그아웃
          </button>
        </div>
      </header>
      {signOut.isError && (
        <p role="alert" className="bg-destructive/10 px-6 py-3 text-center text-sm text-destructive">
          로그아웃하지 못했습니다. 다시 시도해 주세요.
        </p>
      )}
      <main className="mx-auto max-w-300 px-4 pt-6 pb-14 text-sm sm:px-6 sm:pt-8">{children}</main>
    </>
  );
}
