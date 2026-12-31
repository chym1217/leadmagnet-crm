/** 서버의 오류 응답 (backend의 ApiError와 같은 모양) */
type ErrorBody = { code?: string; message?: string; fieldErrors?: Record<string, string> };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, body: ErrorBody) {
    super(body.message ?? "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    this.status = status;
    this.code = body.code ?? "UNKNOWN";
    this.fieldErrors = body.fieldErrors ?? {};
  }
}

const CSRF_COOKIE = "LEADMAGNET-XSRF-TOKEN=";

function csrfToken() {
  const cookie = document.cookie.split("; ").find((item) => item.startsWith(CSRF_COOKIE));
  return cookie && decodeURIComponent(cookie.slice(CSRF_COOKIE.length));
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  // 파일을 올릴 때는 브라우저가 형식을 직접 지정
  const file = body instanceof FormData;
  if (body !== undefined && !file) headers["Content-Type"] = "application/json";
  // 공개 API는 로그인 정보를 쓰지 않아 토큰이 필요 없음
  if (method !== "GET" && path.startsWith("/api/admin/")) {
    // 토큰 쿠키가 없으면 조회 요청으로 먼저 발급
    if (!csrfToken()) await fetch("/api/admin/auth/me");
    headers["X-XSRF-TOKEN"] = csrfToken() ?? "";
  }

  let response: Response;
  try {
    response = await fetch(path, { method, headers, body: body === undefined || file ? body : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, { code: "NETWORK", message: "서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요." });
  }

  const text = await response.text();
  if (!response.ok) {
    let error: ErrorBody = {};
    try {
      error = JSON.parse(text);
    } catch {
      // 프록시 오류처럼 JSON이 아닌 응답은 기본 문구 사용
    }
    throw new ApiError(response.status, error);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
