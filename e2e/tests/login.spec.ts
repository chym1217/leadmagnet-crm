import { expect, test } from "@playwright/test";
import { login, loginAsAdmin } from "./admin";

test("로그인하지 않으면 로그인 화면으로 이동", async ({ page }) => {
  await page.goto("/admin/campaigns");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("로그인하고 로그아웃하면 뒤로 가기로 관리자 화면을 볼 수 없음", async ({ page }) => {
  await login(page);
  await expect(page.getByRole("heading", { name: "캠페인" })).toBeVisible();

  await page.getByRole("link", { name: "통계", exact: true }).click();
  await expect(page.getByRole("heading", { name: "통계" })).toBeVisible();

  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("heading", { name: "로그인" })).toBeVisible();
});

test("비밀번호가 틀리면 이유를 표시하고 로그인 화면에 남음", async ({ page }) => {
  await login(page, "wrong-password");
  await expect(page.getByText("아이디 또는 비밀번호가 올바르지 않습니다.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("빈 칸으로 로그인하면 항목별로 안내", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page.getByText("아이디를 입력해 주세요.")).toBeVisible();
  await expect(page.getByText("비밀번호를 입력해 주세요.")).toBeVisible();
  await expect(page.locator("#username")).toBeFocused();
  // 고치기 시작한 칸의 안내만 제거
  await page.locator("#username").fill("admin");
  await expect(page.getByText("아이디를 입력해 주세요.")).toBeHidden();
  await expect(page.getByText("비밀번호를 입력해 주세요.")).toBeVisible();
});

test("도메인 첫 화면에는 관리자 주소를 표시하지 않음", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "신청 링크로 접속해 주세요" })).toBeVisible();
  await expect(page.locator('a[href*="admin"]')).toHaveCount(0);
});

test("같은 컴퓨터의 다른 시스템이 만든 쿠키가 있어도 로그인할 수 있음", async ({ page, context, baseURL }) => {
  // 브라우저는 포트가 달라도 같은 주소의 쿠키를 함께 사용
  await context.addCookies([
    { name: "XSRF-TOKEN", value: "other-system%3D", url: baseURL! },
    { name: "JSESSIONID", value: "other-system", url: baseURL! },
  ]);
  await loginAsAdmin(page);
  await page.reload();
  await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
});
