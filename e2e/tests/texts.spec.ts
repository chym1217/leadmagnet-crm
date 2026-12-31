import { expect, type Page, test } from "@playwright/test";
import { createCampaignFrom, createLink, loginAsAdmin, publish } from "./admin";

const FORM = `<!doctype html><html lang="ko"><title>TEST_문구</title><body>
  <h1 data-edit="title">원래<br>제목</h1><p data-edit="description">원래 설명</p>
  <form><label>이메일<input name="email" type="email" required></label><button data-edit="button">원래 버튼</button></form></body></html>`;
const ATTACK = `<img src=x onerror="document.title='뚫림';document.body.dataset.hacked='1'">`;

const preview = (page: Page) => page.frameLocator('iframe[title="신청 폼 미리보기"]');
const save = async (page: Page) => {
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("저장했습니다.")).toBeVisible();
};

test.beforeEach(({ page }) => loginAsAdmin(page));

test("캠페인의 제목, 설명, 버튼 문구를 바꾸면 미리보기와 신청 폼에 표시되고, 비우면 원래 문구로 돌아감", async ({ page, browser }) => {
  await createCampaignFrom(page, `TEST_문구 ${Date.now()}`, FORM);
  const title = page.getByLabel("제목", { exact: true });
  const button = page.getByLabel("버튼 문구", { exact: true });
  await expect(title).toHaveValue("원래\n제목");
  await expect(preview(page).getByRole("button")).toHaveText("원래 버튼");

  // 저장하기 전에도 미리보기에 반영하고, 비우면 원래 문구
  await title.fill("새 제목\n둘째 줄");
  await expect(preview(page).getByRole("heading")).toHaveText("새 제목둘째 줄");
  await expect(preview(page).locator("h1 br")).toHaveCount(1);
  await title.fill("");
  await expect(preview(page).getByRole("heading")).toHaveText("원래제목");
  await title.fill("새 제목");
  await button.fill("지금 받기");
  await save(page);
  await publish(page);

  // 공개한 뒤에도 수정 가능
  await page.getByLabel("설명", { exact: true }).fill("고친 설명");
  await button.fill("");
  await save(page);
  await expect(button).toHaveValue("원래 버튼");
  await button.fill("지금 받기");
  await save(page);
  const url = await createLink(page, "X");

  const context = await browser.newContext({ locale: "ko-KR" });
  const visitor = await context.newPage();
  await visitor.goto(url);
  const form = visitor.frameLocator('iframe[title="신청 폼"]');
  await expect(form.getByRole("heading")).toHaveText("새 제목");
  await expect(form.getByText("고친 설명")).toBeVisible();
  // 신청하지 못하면 바꾼 버튼 문구로 다시 표시
  await visitor.route("**/submissions", (route) =>
    route.fulfill({ status: 500, json: { code: "SERVER_ERROR", message: "요청을 처리하지 못했습니다.", fieldErrors: {} } }),
  );
  await form.getByLabel("이메일").fill("texts@example.com");
  await visitor.keyboard.press("Tab");
  await visitor.keyboard.press("Space");
  await form.getByRole("button").click();
  await expect(form.getByRole("button")).toBeEnabled();
  await expect(form.getByRole("button")).toHaveText("지금 받기");
  await context.close();
});

test("문구에 태그를 넣어도 실행되지 않고 글자로 표시됨", async ({ page, browser }) => {
  await createCampaignFrom(page, `TEST_태그 문구 ${Date.now()}`, FORM);
  await page.getByLabel("제목", { exact: true }).fill(ATTACK);
  await page.getByLabel("설명", { exact: true }).fill(`${ATTACK}\n<script>document.body.dataset.hacked='1'</script>`);
  await expect(preview(page).getByRole("heading")).toHaveText(ATTACK);
  await expect(preview(page).locator("img, body[data-hacked]")).toHaveCount(0);
  await save(page);
  await publish(page);
  const url = await createLink(page, "X");

  const context = await browser.newContext({ locale: "ko-KR" });
  const visitor = await context.newPage();
  await visitor.goto(url);
  const form = visitor.frameLocator('iframe[title="신청 폼"]');
  await expect(form.getByRole("heading")).toHaveText(ATTACK);
  await expect(form.getByText("<script>")).toBeVisible();
  await expect(form.locator("img, body[data-hacked]")).toHaveCount(0);
  await context.close();
});

test("문구 표시가 없는 HTML은 수정할 수 없는 이유를 안내", async ({ page }) => {
  await createCampaignFrom(page, `TEST_문구 없음 ${Date.now()}`, '<form><input name="email" type="email" required><button>받기</button></form>');
  await expect(page.getByText("이 HTML에는 수정할 수 있는 문구가 없습니다.")).toBeVisible();
  await expect(page.getByLabel("버튼 문구", { exact: true })).toHaveCount(0);
});
