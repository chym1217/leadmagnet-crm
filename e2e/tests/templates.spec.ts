import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./admin";

test.beforeEach(({ page }) => loginAsAdmin(page));

test("처음부터 있는 기본 템플릿을 검색하자마자 열 수 있음", async ({ page }) => {
  await page.getByRole("link", { name: "HTML 템플릿" }).click();
  await page.getByPlaceholder("템플릿이나 파일 이름 검색").fill("basic-template.html");
  await page.getByRole("link", { name: "기본 템플릿" }).first().click();
  await expect(page.getByRole("heading", { name: "기본 템플릿", level: 1 })).toBeVisible();
  await expect(page.frameLocator('iframe[title="신청 폼 미리보기"]').getByRole("button", { name: "신청하기" })).toBeVisible();
});

test("HTML을 등록하고, 목록에서 찾고, 사용을 중지할 수 있음", async ({ page }) => {
  const name = `TEST_템플릿 ${Date.now()}`;
  await page.getByRole("link", { name: "HTML 템플릿" }).click();
  await page.getByRole("link", { name: "HTML 등록" }).first().click();

  await page.locator("#html-file").setInputFiles("fixtures/guide-form.html");
  await expect(page.getByText("입력칸 3개를 찾았습니다.")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "관심 있는 주제선택드롭다운콘텐츠 기획영상 편집광고 운영" }).first()).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "이메일필수이메일" }).first()).toBeVisible();
  await expect(page.getByText("캠페인마다 수정할 수 있는 문구를 찾았습니다: 제목, 설명, 버튼 문구")).toBeVisible();
  const preview = page.frameLocator('iframe[title="신청 폼 미리보기"]');
  await expect(preview.getByRole("button", { name: "무료 가이드 받기" })).toBeVisible();

  await page.getByLabel("템플릿 이름").fill(name);
  await page.getByRole("button", { name: "등록", exact: true }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await expect(preview.getByLabel("이메일")).toBeVisible();

  await page.getByRole("button", { name: "크게 보기" }).click();
  const large = page.frameLocator('iframe[title="신청 폼 크게 보기"]');
  const width = () => large.locator("html").evaluate((html) => html.clientWidth);
  await expect.poll(width).toBeGreaterThan(1000);
  await page.getByRole("button", { name: "휴대폰" }).click();
  await expect.poll(width).toBe(390);
  await page.getByRole("button", { name: "닫기" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("button", { name: "사용 중지" }).click();
  await expect(page.getByText("새 캠페인에서 선택할 수 없습니다.")).toBeVisible();

  await page.getByRole("link", { name: "HTML 템플릿" }).first().click();
  await page.getByPlaceholder("템플릿이나 파일 이름 검색").fill(name);
  await page.getByRole("button", { name: "사용 안 함" }).click();
  await expect(page.getByRole("row", { name })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("1개 중 1~1");
  await page.getByRole("button", { name: "사용", exact: true }).click();
  await expect(page.getByText("조건에 맞는 템플릿이 없습니다")).toBeVisible();
});

test("프롬프트를 복사하고, 열고 닫을 수 있음", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/admin/templates/new");
  await page.getByRole("button", { name: "프롬프트 복사" }).click();

  await expect(page.getByText("프롬프트를 복사했습니다.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('data-edit="title"');
  expect(copied).toContain("- 제목: [");
  expect(copied).toContain("■ 그 외 요청");

  const prompt = page.getByText("신청 페이지를 HTML 파일 하나로 만들어 주세요.");
  await expect(prompt).toBeVisible();
  await page.getByText("프롬프트 닫기").click();
  await expect(prompt).toBeHidden();
  await page.getByText("프롬프트 보기").click();
  await expect(prompt).toBeVisible();
});

test("잘못된 파일은 이유를 표시하고 등록할 수 없음", async ({ page }) => {
  await page.goto("/admin/templates/new");
  const input = page.locator("#html-file");
  const file = (name: string, buffer: Buffer) => ({ name, mimeType: "text/html", buffer });

  await input.setInputFiles(file("guide.txt", Buffer.from("<form></form>")));
  await expect(page.getByText(".html 파일만 등록할 수 있습니다.")).toBeVisible();
  await input.setInputFiles(file("big.html", Buffer.alloc(1024 * 1024 + 1, " ")));
  await expect(page.getByText("파일은 1MB까지 올릴 수 있습니다.")).toBeVisible();
  await input.setInputFiles(file("empty.html", Buffer.from("<p>안녕하세요</p>")));
  await expect(page.getByText("form 태그를 찾지 못했습니다.")).toBeVisible();
  await expect(page.getByRole("button", { name: "등록", exact: true })).toBeHidden();
});
