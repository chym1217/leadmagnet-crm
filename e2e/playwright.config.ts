import { defineConfig, devices } from "@playwright/test";

try {
  // 저장소 최상위의 .env에 있는 운영자 계정 사용
  process.loadEnvFile("../.env");
} catch {
  // CI처럼 파일이 없으면 환경변수 사용
}

export default defineConfig({
  testDir: "./tests",
  reporter: "list",
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    // 비밀번호가 기록에 남지 않도록 추적 파일은 만들지 않음
    trace: "off",
    locale: "ko-KR",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL } }],
});
