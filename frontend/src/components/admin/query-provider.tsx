"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { meQueryKey } from "@/features/auth/auth";
import { ApiError } from "@/lib/api";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () => {
      // 사용 중에 로그인이 풀리면 로그인 정보를 다시 확인해 로그인 화면으로 이동
      const onError = (error: Error) => {
        if (error instanceof ApiError && error.code === "LOGIN_REQUIRED") {
          void client.resetQueries({ queryKey: meQueryKey });
        }
      };
      const client: QueryClient = new QueryClient({
        queryCache: new QueryCache({ onError: (error, query) => query.queryKey[0] !== meQueryKey[0] && onError(error) }),
        mutationCache: new MutationCache({ onError }),
        defaultOptions: {
          // 기본값은 인터넷이 끊기면 다시 연결될 때까지 기다리므로, 바로 요청해 오류를 안내
          mutations: { networkMode: "always" },
          queries: {
            networkMode: "always",
            // 요청이 잘못된 오류(4xx)는 다시 시도해도 같으므로 제외
            retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
          },
        },
      });
      return client;
    },
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
