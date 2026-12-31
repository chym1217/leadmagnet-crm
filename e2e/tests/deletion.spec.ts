import { expect, type Page, test } from "@playwright/test";
import { createCampaignFrom, createLink, loginAsAdmin, publish } from "./admin";
import { formOf, openAsVisitor, privacy } from "./visitor";

const HTML = (name: string) => `<!doctype html><html><head><title>${name}</title></head><body><form>
  <label>이메일<input type="email" name="email" required></label><button>신청하기</button></form></body></html>`;

test.beforeEach(({ page }) => loginAsAdmin(page));

/** 삭제 창을 열고 PC와 휴대폰 폭에서 옆으로 밀리지 않는지 확인 */
async function openDialog(page: Page, title: string, shot: string) {
  await page.getByRole("button", { name: "삭제", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: title });
  await expect(dialog).toBeVisible();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}${shot}-${width}.png` });
  }
  return dialog;
}

test("쓰지 않는 캠페인과 템플릿을 확인한 뒤 삭제하고, 사용 중인 템플릿은 삭제할 수 없음", async ({ page }) => {
  // 안내가 옆으로 넘치지 않는지 함께 확인할 긴 이름
  const name = `TEST_삭제 ${Date.now()} 이름이 아주 긴 캠페인도 안내`;
  await createCampaignFrom(page, name, HTML(name));
  const campaignUrl = page.url();

  await page.goto("/admin/templates");
  await page.getByPlaceholder("템플릿이나 파일 이름 검색").fill(name);
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name: "사용한 캠페인 1" })).toBeVisible();
  const templateUrl = page.url();
  const blocked = await openDialog(page, "삭제할 수 없는 템플릿입니다", "del-template-blocked");
  await expect(blocked).toContainText("캠페인에서 사용 중인 템플릿은 삭제할 수 없습니다.");
  await blocked.getByRole("button", { name: "확인" }).click();
  await expect(blocked).toBeHidden();

  // 저장하지 않은 내용이 있어도 삭제 확인만 표시
  await page.goto(campaignUrl);
  await page.getByLabel("완료 문구").fill("저장하지 않은 문구");
  const confirm = await openDialog(page, "캠페인을 삭제할까요?", "del-campaign");
  await confirm.getByRole("button", { name: "취소" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await expect(page.getByLabel("완료 문구")).toHaveValue("저장하지 않은 문구");
  await page.getByRole("button", { name: "삭제", exact: true }).click();
  await confirm.getByRole("button", { name: "삭제" }).click();
  await expect(page.getByRole("heading", { name: "캠페인", level: 1 })).toBeVisible();
  const done = page.getByText("' 캠페인을 삭제했습니다.");
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(done).toBeInViewport({ ratio: 1 });
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}del-done-${width}.png` });
  }
  await expect(done).toBeHidden({ timeout: 7000 });
  await page.getByPlaceholder("캠페인이나 템플릿 이름 검색").fill(name);
  await expect(page.getByText("조건에 맞는 캠페인이 없습니다")).toBeVisible();
  await page.goto(campaignUrl);
  await expect(page.getByText("캠페인을 찾을 수 없습니다")).toBeVisible();

  await page.goto(templateUrl);
  await expect(page.getByText("아직 사용한 캠페인이 없습니다.")).toBeVisible();
  await (await openDialog(page, "템플릿을 삭제할까요?", "del-template")).getByRole("button", { name: "삭제" }).click();
  await expect(page.getByRole("heading", { name: "HTML 템플릿", level: 1 })).toBeVisible();
  await expect(page.getByText("' 템플릿을 삭제했습니다.")).toBeVisible();
  await page.goto(templateUrl);
  await expect(page.getByText("템플릿을 찾을 수 없습니다")).toBeVisible();
});

test("공개 중인 캠페인은 중지해야 삭제할 수 있고, 창을 연 뒤 신청이 들어오면 삭제를 거절함", async ({ page, browser, baseURL }) => {
  const name = `TEST_삭제 거절 ${Date.now()}`;
  await createCampaignFrom(page, name, HTML(name));
  await publish(page);
  const link = await createLink(page, "인스타그램");
  const blocked = await openDialog(page, "삭제할 수 없는 캠페인입니다", "del-open");
  await expect(blocked).toContainText("공개 중이거나 신청자가 있는 캠페인은 삭제할 수 없습니다.");
  await blocked.getByRole("button", { name: "확인" }).click();

  const visitor = await openAsVisitor(browser, new URL(link, baseURL).href);
  await formOf(visitor).getByLabel("이메일").fill("test-delete@example.com");
  await privacy(visitor).check();

  await page.getByRole("link", { name: "신청 폼", exact: true }).click();
  await page.getByRole("button", { name: "신청 받기 중지" }).click();
  await expect(page.getByText("신청 받기를 중지했습니다.")).toBeVisible();
  const confirm = await openDialog(page, "캠페인을 삭제할까요?", "del-closed");
  await expect(confirm).toContainText("통계의 방문 수도 줄어듭니다.");

  // 다른 창에서 다시 공개한 사이 신청이 들어온 상황
  const other = await page.context().newPage();
  await other.goto(page.url());
  await other.getByRole("button", { name: "다시 공개" }).click();
  await expect(other.getByText("신청을 받기 시작했습니다.")).toBeVisible();
  await formOf(visitor).getByRole("button", { name: "신청하기" }).click();
  await expect(visitor.getByText("신청해 주셔서 감사합니다.")).toBeVisible();

  await confirm.getByRole("button", { name: "삭제" }).click();
  // 확인 창 대신 삭제할 수 없는 조건만 표시하고, 뒤의 화면도 다시 조회
  await expect(blocked).toContainText("공개 중이거나 신청자가 있는 캠페인은 삭제할 수 없습니다.");
  await expect(confirm).toBeHidden();
  await expect(blocked.getByRole("button", { name: "삭제" })).toHaveCount(0);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}del-rejected.png` });
  await blocked.getByRole("button", { name: "확인" }).click();
  await expect(page.getByRole("heading", { name: `${name} 공개`, level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "신청 받기 중지" })).toBeVisible();
});

test("다른 창에서 이미 삭제했으면 목록으로 이동해 안내하고, 인터넷이 끊기면 다시 시도할 수 있음", async ({ page, context }) => {
  const name = `TEST_두 번 삭제 ${Date.now()}`;
  await createCampaignFrom(page, name, HTML(name));
  const confirm = await openDialog(page, "캠페인을 삭제할까요?", "del-twice");

  await context.setOffline(true);
  await confirm.getByRole("button", { name: "삭제" }).click();
  await expect(confirm.getByRole("alert")).toHaveText("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.");
  await context.setOffline(false);

  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByRole("button", { name: "삭제", exact: true }).click();
  await other.getByRole("dialog").getByRole("button", { name: "삭제" }).click();
  await expect(other.getByText("' 캠페인을 삭제했습니다.")).toBeVisible();

  await confirm.getByRole("button", { name: "삭제" }).click();
  await expect(page.getByText("' 캠페인은 이미 삭제되었습니다.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "캠페인", level: 1 })).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}del-already.png` });
});
