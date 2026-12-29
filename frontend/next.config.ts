import type { NextConfig } from "next";

const apiUrl = process.env.API_URL ?? "http://127.0.0.1:8090";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // 등록한 HTML이 iframe 안에서 다른 사이트로 이동하며 정보를 보내는 것 차단
  {
    key: "Content-Security-Policy",
    value: "frame-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  },
];

const nextConfig: NextConfig = {
  // Docker 이미지에 실행에 필요한 파일만 포함
  output: "standalone",
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // 브라우저는 화면과 같은 주소로만 요청하고, API 서버는 외부에 공개하지 않음
  rewrites: async () => [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }],
  headers: async () => [
    { source: "/((?!api/).*)", headers: securityHeaders },
    // 로그아웃 후 뒤로 가기로 이전 화면이 표시되는 것 방지
    { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "no-store, private" }] },
  ],
};

export default nextConfig;
