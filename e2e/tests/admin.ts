import { expect, type Page } from "@playwright/test";

const username = process.env.ADMIN_USERNAME ?? "";
const password = process.env.ADMIN_PASSWORD ?? "";

export async function login(page: Page, secret = password) {
  await page.goto("/admin/login");
  await page.getByLabel("아이디").fill(username);
  await page.getByLabel("비밀번호", { exact: true }).fill(secret);
  await page.getByRole("button", { name: "로그인" }).click();
}

export async function loginAsAdmin(page: Page) {
  await login(page);
  await expect(page.getByRole("heading", { name: "캠페인", level: 1 })).toBeVisible();
}
