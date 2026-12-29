import { type Browser, expect, type Page, test } from "@playwright/test";
import { createCampaignFrom, createLink, loginAsAdmin, publish } from "./admin";

const FORM = `<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>TEST_신청</title>
  <style>body{margin:0;min-height:100vh;padding:24px;box-sizing:border-box;background:rgb(237,226,250);font-family:sans-serif}
  input,select{display:block;width:100%;height:44px;margin:6px 0 16px;box-sizing:border-box}button{width:100%;height:48px;border:0;background:rgb(74,20,140);color:#fff}</style></head>
  <body><h1>무료 가이드</h1><form onsubmit="alert('가짜 완료'); return false">
  <label>이메일<input name="email" type="email" required></label><label>이름<input name="name"></label><label>연락처<input name="phone" type="tel"></label>
  <fieldset><legend>관심 분야</legend><label><input type="checkbox" name="like" value="1" style="display:inline;width:auto;height:auto">기획</label>
  <label><input type="checkbox" name="like" value="2" style="display:inline;width:auto;height:auto">편집</label></fieldset>
  <button type="submit" onclick="document.title='가짜'">가이드 받기</button></form></body></html>`;

/** 관리자와 쿠키를 나누지 않는 방문자. 닫힌 Shadow DOM은 테스트에서도 볼 수 없어 열린 상태로 변경 */
async function openAsVisitor(browser: Browser, url: string, width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale: "ko-KR" });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (options) {
      return attach.call(this, { ...options, mode: "open" });
    };
  });
  await page.goto(url);
  return page;
}

const formOf = (page: Page) => page.frameLocator('iframe[title="신청 폼"]');
const privacy = (page: Page) => formOf(page).getByRole("checkbox", { name: "개인정보 수집 및 이용 동의 (필수)" });

test("방문자가 링크로 들어와 신청하면 완료 화면이 표시되고 신청자 명단에 저장됨", async ({ page, browser }) => {
  await loginAsAdmin(page);
  await createCampaignFrom(page, `TEST_신청 ${Date.now()}`, FORM);
  await page.getByRole("checkbox", { name: "관심 분야 필수" }).check();
  await page.getByLabel("자료 링크 (선택)").fill("https://example.com/guide");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("저장했습니다.")).toBeVisible();
  await publish(page);
  const url = await createLink(page, "인스타그램");

  const visitor = await openAsVisitor(browser, url);
  const dialogs: string[] = [];
  visitor.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  const form = formOf(visitor);
  const button = form.locator("button");
  const alert = form.getByRole("alert");

  // 빠진 항목과 동의를 차례로 안내하고 입력한 내용은 유지
  await form.getByLabel("이메일").fill("Visitor@example.com");
  await button.click();
  await expect(alert).toHaveText("입력한 내용을 확인해 주세요.");
  await form.getByLabel("편집").check();
  await button.click();
  await expect(alert).toHaveText("개인정보 수집 및 이용에 동의해 주세요.");
  await privacy(visitor).check();

  // 서버가 거절하면 이유를 표시하고 다시 신청할 수 있음
  await form.getByLabel("연락처").fill("123");
  await button.click();
  await expect(alert).toContainText("연락처: 연락처 형식이 올바르지 않습니다.");
  await expect(button).toBeEnabled();
  await expect(button).toHaveText("가이드 받기");
  await expect(form.getByLabel("이메일")).toHaveValue("Visitor@example.com");
  if (process.env.SHOT) await visitor.screenshot({ path: process.env.SHOT + "p5-form-m.png" });
  await form.getByLabel("연락처").fill("010-1234-5678");
  await form.getByLabel("이름").fill("홍길동");

  // 신청하는 동안에는 다시 누를 수 없음
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await visitor.route("**/submissions", async (route) => {
    await held;
    await route.continue();
  });
  await form.getByLabel("이름").press("Enter");
  await expect(button).toBeDisabled();
  await expect(button).toHaveText("신청하는 중");
  release();
  await expect(visitor.getByRole("heading", { name: "신청이 완료되었습니다" })).toBeFocused();
  await expect(visitor.getByRole("link", { name: "자료 받기" })).toHaveAttribute("href", "https://example.com/guide");
  await expect(visitor.getByRole("region", { name: "신청 완료" })).toHaveCSS("background-color", "rgb(237, 226, 250)");
  if (process.env.SHOT) await visitor.screenshot({ path: process.env.SHOT + "p5-done-m.png" });
  expect(dialogs).toEqual([]);

  // 같은 이메일로 다시 신청하면 새로 저장하지 않음
  const again = await openAsVisitor(browser, url, 1440);
  await formOf(again).getByLabel("이메일").fill("visitor@example.com");
  await formOf(again).getByLabel("기획").check();
  await privacy(again).check();
  if (process.env.SHOT) await again.screenshot({ path: process.env.SHOT + "p5-form-pc.png" });
  await formOf(again).locator("button").click();
  await expect(again.getByRole("heading", { name: "이미 신청하셨습니다" })).toBeVisible();
  await expect(again.getByRole("link", { name: "자료 받기" })).toBeVisible();

  await page.getByRole("link", { name: /^신청자/ }).click();
  await expect(page.getByRole("row")).toHaveCount(2);
  await expect(page.getByRole("row").nth(1)).toContainText(/1\s*홍길동\s*visitor@example.com\s*010-1234-5678\s*편집\s*동의\s*미동의\s*인스타그램/, { useInnerText: true });
  await expect(page.getByRole("columnheader", { name: "관심 분야" })).toBeVisible();
  if (process.env.SHOT) {
    await page.screenshot({ path: process.env.SHOT + "p5-leads-pc.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: process.env.SHOT + "p5-leads-m.png" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByRole("button", { name: "홍길동 신청 내용 보기" }).click();
  const detail = page.getByRole("dialog", { name: "홍길동" });
  await expect(detail).toContainText("관심 분야편집");
  await expect(detail).toContainText("광고 수신 동의동의하지 않음");
  await expect(detail).toContainText("목적: 무료 자료 제공 및 안내");
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "p5-detail-m.png" });
  await detail.getByRole("button", { name: "닫기" }).click();
  await page.setViewportSize({ width: 1280, height: 720 });
  const empty = page.getByText("조건에 맞는 신청자가 없습니다");
  await expect(page.getByRole("list", { name: "채널별 인원수" })).toHaveText("전체 1명인스타그램 1명X 0명유튜브 0명스레드 0명");
  const channels = page.getByRole("group", { name: "채널" });
  await channels.getByRole("button", { name: "유튜브" }).click();
  await expect(empty).toBeVisible();
  await channels.getByRole("button", { name: "인스타그램" }).click();
  await expect(page.getByRole("row")).toHaveCount(2);
  await expect(channels.getByRole("button", { pressed: true })).toHaveText(["인스타그램", "유튜브"]);
  await channels.getByRole("button", { name: "인스타그램" }).click();
  await expect(empty).toBeVisible();
  await page.getByRole("button", { name: "조건 지우기" }).click();
  await page.getByLabel("광고 수신 동의").selectOption("광고 미동의");
  await page.getByLabel("검색할 항목").selectOption("이메일");
  await page.getByPlaceholder("이메일 검색").fill("홍길동");
  await expect(empty).toBeVisible();
  await page.getByLabel("검색할 항목").selectOption("이름");
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByLabel("광고 수신 동의").selectOption("광고 동의");
  await expect(page.getByRole("list", { name: "채널별 인원수" })).toContainText("인스타그램 0명");
});

test("작성하는 동안 동의 문구가 바뀌면 새 문구로 다시 동의받고, 중지하면 신청할 수 없음", async ({ page, browser }) => {
  await loginAsAdmin(page);
  await createCampaignFrom(page, `TEST_문구 변경 ${Date.now()}`, FORM);
  await publish(page);
  const url = await createLink(page, "X");
  const visitor = await openAsVisitor(browser, url);
  await formOf(visitor).getByLabel("이메일").fill("changed@example.com");
  await privacy(visitor).check();

  await page.getByRole("link", { name: "신청 폼" }).click();
  await page.getByLabel("수집 목적").fill("새 목적");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("저장했습니다.")).toBeVisible();

  await formOf(visitor).locator("button").click();
  await expect(formOf(visitor).getByRole("alert")).toHaveText("개인정보 안내가 바뀌었습니다. 다시 확인하고 동의해 주세요.");
  await expect(privacy(visitor)).not.toBeChecked();
  await expect(formOf(visitor).getByLabel("이메일")).toHaveValue("changed@example.com");
  await formOf(visitor).getByText("자세히 보기").click();
  await expect(formOf(visitor).getByText("새 목적")).toBeVisible();
  await privacy(visitor).check();
  await formOf(visitor).locator("button").click();
  await expect(visitor.getByRole("heading", { name: "신청이 완료되었습니다" })).toBeVisible();

  await page.getByRole("button", { name: "신청 받기 중지" }).click();
  await expect(page.getByText("신청 받기를 중지했습니다.")).toBeVisible();
  await visitor.goto(url);
  await expect(visitor.getByRole("heading", { name: "지금은 신청할 수 없습니다" })).toBeVisible();
  await visitor.goto("/f/AAAAAAAAAA");
  await expect(visitor.getByRole("heading", { name: "지금은 신청할 수 없습니다" })).toBeVisible();
  if (process.env.SHOT) await visitor.screenshot({ path: process.env.SHOT + "p5-closed-m.png" });
});
