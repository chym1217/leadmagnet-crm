"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";
import { login, meQueryKey, useMe } from "./auth";

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // 이미 로그인한 운영자는 첫 화면으로 이동
  useEffect(() => {
    if (me) router.replace("/admin/campaigns");
  }, [me, router]);

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (user) => queryClient.setQueryData(meQueryKey, user),
    onError: (error) => {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      if (passwordRef.current) passwordRef.current.value = "";
      passwordRef.current?.focus();
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const username = usernameRef.current?.value.trim() ?? "";
    const password = passwordRef.current?.value ?? "";
    const next: Record<string, string> = {};
    if (!username) next.username = "아이디를 입력해 주세요.";
    if (!password) next.password = "비밀번호를 입력해 주세요.";
    setErrors(next);
    mutation.reset();
    if (next.username) usernameRef.current?.focus();
    else if (next.password) passwordRef.current?.focus();
    else mutation.mutate({ username, password });
  }

  const pending = mutation.isPending || mutation.isSuccess;
  const message = mutation.error && Object.keys(errors).length === 0 ? mutation.error.message : "";

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-101 px-8 py-10 min-[1600px]:max-w-120">
      <h1 className="mb-7 text-3xl font-bold tracking-tight">로그인</h1>
      <div className="grid gap-4.5">
        <div className="grid gap-2">
          <Label htmlFor="username">아이디</Label>
          <Input
            id="username"
            ref={usernameRef}
            autoComplete="username"
            autoCapitalize="none"
            maxLength={50}
            className="sm:h-12 md:text-[15px]"
            aria-invalid={!!errors.username}
            aria-describedby="username-error"
          />
          <FieldError id="username-error" message={errors.username} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">비밀번호</Label>
          <div className="relative">
            <Input
              id="password"
              ref={passwordRef}
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              maxLength={100}
              className="pr-13 sm:h-12 md:text-[15px]"
              aria-invalid={!!errors.password}
              aria-describedby="password-error"
            />
            <button
              type="button"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? "비밀번호 숨기기" : "비밀번호 보기"}
              className="absolute top-0 right-1 grid size-11 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:text-foreground sm:top-0.5"
            >
              {visible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
            </button>
          </div>
          <FieldError id="password-error" message={errors.password} />
        </div>
      </div>
      <p role="alert" className="mt-4 text-sm text-destructive empty:hidden">
        {message}
      </p>
      <Button type="submit" size="lg" disabled={pending} className="mt-6 w-full">
        {pending ? "로그인하는 중" : "로그인"}
      </Button>
    </form>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <p id={id} className="text-sm text-destructive empty:hidden">
      {message}
    </p>
  );
}
