import { type Browser, expect, type Page, test } from "@playwright/test";
import { createCampaignFrom, createLink, loginAsAdmin, publish } from "./admin";

const FORM = `<!doctype html><html lang="ko"><title>TEST_통계</title><body><form>
  <label>이메일<input name="email" type="email" required></label><button>받기</button></form></body></html>`;

/** 새 방문자로 링크를 열고, 이메일이 있으면 신청 */
async function visit(browser: Browser, url: string, email?: string) {
  const context = await browser.newContext({ locale: "ko-KR" });
  const page = await context.newPage();
  // 닫힌 Shadow DOM 안의 동의 칸을 테스트에서 누르기 위해 열린 상태로 변경
  await page.addInitScript(() => {
    const attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (options) {
      return attach.call(this, { ...options, mode: "open" });
    };
  });
  const recorded = page.waitForResponse((response) => response.url().endsWith("/visits"));
  await page.goto(url);
  await recorded;
  if (email) {
    const form = page.frameLocator('iframe[title="신청 폼"]');
    await form.getByLabel("이메일").fill(email);
    await form.getByRole("checkbox", { name: "개인정보 수집 및 이용 동의 (필수)" }).check();
    await form.getByRole("button", { name: "받기" }).click();
    await expect(page.getByText("신청해 주셔서 감사합니다.")).toBeVisible();
  }
  await context.close();
}

const summary = (page: Page) => page.getByLabel("전체 성과").getByRole("definition");
const row = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name }).getByRole("cell");

test("방문과 신청이 캠페인의 성과, 통계, 캠페인 목록에 채널별로 표시됨", async ({ page, browser }) => {
  const name = `TEST_통계 ${Date.now()}`;
  await loginAsAdmin(page);
  await createCampaignFrom(page, name, FORM);
  await publish(page);
  const instagram = await createLink(page, "인스타그램");
  const youtube = await createLink(page, "유튜브");

  await page.getByRole("link", { name: "성과", exact: true }).click();
  await expect(page.getByText("아직 방문이 없습니다")).toBeVisible();
  await expect(summary(page)).toHaveText(["0", "0", "0", "-"]);

  await visit(browser, instagram, "stats@example.com");
  await visit(browser, instagram);
  await visit(browser, youtube);

  // 채널별: 전환율이 높은 순서
  await page.reload();
  await expect(summary(page)).toHaveText(["3", "3", "1", "33.3%"]);
  await expect(page.getByRole("row").nth(1)).toContainText("인스타그램");
  await expect(row(page, "인스타그램").last()).toHaveText(/50\.0%/);
  await expect(row(page, "유튜브").last()).toHaveText(/0\.0%/);
  await expect(page.getByRole("row", { name: /스레드/ })).toHaveCount(0);

  // 기간별: 오늘 하루에 모임
  await page.getByRole("button", { name: "기간별" }).click();
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByRole("button", { name: "월별" }).click();
  await expect(page.getByRole("row", { name: /\d{4}년 \d+월/ })).toHaveCount(1);

  // 통계 메뉴: 검색해서 캠페인 상세의 성과로 이동
  await page.getByRole("link", { name: "통계", exact: true }).click();
  await page.getByPlaceholder("캠페인 이름 검색").fill(name);
  await expect(page.getByRole("row")).toHaveCount(2);
  await expect(row(page, name).last()).toHaveText(/33\.3%/);
  await page.getByRole("link", { name }).click();
  await expect(page).toHaveURL(/\/stats$/);
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();

  // 캠페인 목록의 신청자 수
  await page.goto("/admin/campaigns");
  await expect(page.getByRole("row").filter({ hasText: name }).getByRole("cell", { name: "1명", exact: true })).toBeVisible();
});

test("기간을 고르면 그 기간의 성과만 표시되고 새로고침해도 유지됨", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/admin/stats");
  await expect(page.getByRole("button", { name: "최근 30일" })).toHaveAttribute("aria-pressed", "true");
  const help = page.getByText("링크를 연 사람 수입니다.").filter({ visible: true });
  await expect(help).toHaveCount(0);
  await page.getByRole("button", { name: "방문자 도움말" }).click();
  await expect(help).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(help).toHaveCount(0);

  // 시작일을 종료일보다 늦게 고르면 같은 날로 맞춤
  await page.getByLabel("종료일").fill("2001-01-05");
  await expect(page.getByLabel("시작일")).toHaveValue("2001-01-05");
  await expect(page.getByText("선택한 기간에 방문이 없습니다")).toBeVisible();
  await expect(summary(page)).toHaveText(["0", "0", "0", "-"]);
  await page.getByLabel("시작일").fill("2001-01-01");
  await page.getByRole("button", { name: "채널별" }).click();
  await expect(page).toHaveURL(/view=channels/);
  await page.reload();
  await expect(page.getByLabel("시작일")).toHaveValue("2001-01-01");
  await expect(page.getByLabel("종료일")).toHaveValue("2001-01-05");
  await expect(page.getByRole("button", { name: "채널별" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "최근 7일" }).click();
  await expect(page).toHaveURL(/period=7/);
  await expect(page.getByLabel("시작일")).not.toHaveValue("2001-01-01");
});

test("통계를 불러오지 못하면 안내하고 다시 시도할 수 있음", async ({ page }) => {
  await loginAsAdmin(page);
  await page.route("**/api/admin/stats/**", (route) =>
    route.fulfill({ status: 500, json: { code: "SERVER_ERROR", message: "요청을 처리하지 못했습니다.", fieldErrors: {} } }),
  );
  await page.goto("/admin/stats");
  await expect(page.getByText("캠페인 목록을 불러오지 못했습니다")).toBeVisible({ timeout: 15_000 });
  await page.unroute("**/api/admin/stats/**");
  await page.getByRole("button", { name: "다시 시도" }).click();
  await expect(page.getByText("캠페인 목록을 불러오지 못했습니다")).toHaveCount(0);
});
