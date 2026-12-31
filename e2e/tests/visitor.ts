import type { Browser, Page } from "@playwright/test";

/** 관리자와 쿠키를 나누지 않는 방문자. 닫힌 Shadow DOM은 테스트에서도 볼 수 없어 열린 상태로 변경 */
export async function openAsVisitor(browser: Browser, url: string, width = 390) {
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

export const formOf = (page: Page) => page.frameLocator('iframe[title="신청 폼"]');
export const privacy = (page: Page) => formOf(page).getByRole("checkbox", { name: "개인정보 수집 및 이용 동의 (필수)" });
