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

/** HTML을 등록하고 캠페인을 만들어 신청 폼 설정 화면으로 이동 */
export async function createCampaignFrom(page: Page, name: string, html: string | Buffer) {
  await page.goto("/admin/templates/new");
  await page.locator("#html-file").setInputFiles({ name: "TEST_form.html", mimeType: "text/html", buffer: Buffer.from(html) });
  await page.getByRole("button", { name: "등록", exact: true }).click();
  await page.getByRole("link", { name: "캠페인 만들기" }).click();
  await page.getByLabel("캠페인 이름").fill(name);
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

export async function publish(page: Page) {
  await page.getByRole("button", { name: "공개하기" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "공개하기" }).click();
  await expect(page.getByText("신청을 받기 시작했습니다.")).toBeVisible();
}

/** 채널의 배포 링크를 만들고 주소 반환 */
export async function createLink(page: Page, channel: string) {
  await page.getByRole("link", { name: "배포 링크" }).click();
  await page.getByRole("button", { name: `${channel} 링크 만들기` }).click();
  const link = page.getByRole("listitem").filter({ hasText: channel }).getByRole("link");
  return (await link.getAttribute("href"))!;
}
