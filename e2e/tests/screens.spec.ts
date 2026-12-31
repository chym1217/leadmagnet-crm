import { expect, test } from "@playwright/test";
import { createCampaignFrom, createLink, loginAsAdmin, publish } from "./admin";
import { formOf, openAsVisitor, privacy } from "./visitor";

const ATTACK = `<img src=x onerror="document.body.dataset.hacked='1'"><b>굵게</b>`;

test("없는 주소는 한국어로 안내하고, 관리자 주소에서만 이동 버튼을 표시", async ({ page }) => {
  const heading = page.getByRole("heading", { name: "페이지를 찾을 수 없습니다" });
  const move = page.getByRole("link", { name: "캠페인으로 이동" });
  for (const path of ["/none", "/f/a/b"]) {
    await page.goto(path);
    await expect(heading).toBeVisible();
    await expect(move).toHaveCount(0);
  }
  await loginAsAdmin(page);
  for (const path of ["/admin/none", "/admin/none/deep", "/admin/campaigns/abc/form", "/admin/templates/abc"]) {
    await page.goto(path);
    await expect(heading).toBeVisible();
    await expect(move).toBeVisible();
  }
  await move.click();
  await expect(page.getByRole("heading", { name: "캠페인", level: 1 })).toBeVisible();
});

test("한글이나 이모지가 섞인 배포 링크는 신청할 수 없다고 안내", async ({ page }) => {
  for (const code of ["가나다", "😀", "AAAAAAAAA가", "a/b", "a%b"]) {
    await page.goto(`/f/${encodeURIComponent(code)}`);
    await expect(page.getByRole("heading", { name: "지금은 신청할 수 없습니다" })).toBeVisible();
  }
});

test("이름이 길어도 PC와 휴대폰에서 화면이 옆으로 밀리지 않음", async ({ page }) => {
  test.slow();
  await loginAsAdmin(page);
  const long = (head: string, max = 50) => (head + Date.now() + "W".repeat(max)).slice(0, max);
  const template = long("TEST_긴템플릿", 100);
  const campaign = long("TEST_긴캠페인");
  const fields = Array.from({ length: 12 }, (_, i) => `<label>${"긴표시이름".repeat(9)}${i}<input name="f${i}"></label>`).join("");
  await page.goto("/admin/templates/new");
  await page.locator("#html-file").setInputFiles({
    name: `TEST_${"긴파일이름".repeat(15)}.html`,
    mimeType: "text/html",
    buffer: Buffer.from(`<form><label>이메일<input name="email" type="email" required></label>${fields}<button>신청</button></form>`),
  });
  await page.getByLabel("템플릿 이름").fill(template);
  await page.getByRole("button", { name: "등록", exact: true }).click();
  await page.getByRole("link", { name: "캠페인 만들기" }).click();
  await page.getByLabel("캠페인 이름").fill(campaign);
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  // 상세 화면의 제목은 줄이지 않고 모두 표시
  await expect(page.getByRole("heading", { name: campaign, level: 1 })).toBeVisible();
  const campaignUrl = page.url().replace(/\/form$/, "");
  const templateId = await page.evaluate(async (path) => (await (await fetch(path)).json()).templateId, `/api/admin/campaigns/${campaignUrl.split("/").at(-1)}/form`);
  await publish(page);
  const url = await createLink(page, "X");
  const sent = await page.request.get(url.replace("/f/", "/api/public/forms/"));
  const { consentVersion } = await sent.json();
  const saved = await page.request.post(url.replace("/f/", "/api/public/forms/") + "/submissions", {
    data: { answers: { email: [`${"a".repeat(60)}@example.com`], f0: ["W".repeat(500)] }, privacyAgreed: true, marketingAgreed: false, consentVersion },
  });
  expect(saved.status()).toBe(201);

  const paths = [
    "/admin/campaigns",
    "/admin/campaigns/new",
    ...["stats", "form", "links", "leads"].map((tab) => `${campaignUrl}/${tab}`),
    `${campaignUrl}/stats?view=timeline`,
    "/admin/templates",
    `/admin/templates/${templateId}`,
    "/admin/stats",
    "/admin/stats?view=channels",
    "/admin/stats?view=timeline",
  ];
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("section, h1, h2, dialog")].every((el) => el.getBoundingClientRect().right <= innerWidth + 1));
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText("불러오는 중입니다.")).toHaveCount(0);
      expect(await fits(), `${width}px ${path}`).toBe(true);
      // 휴대폰의 목록은 이름 칸이 남는 너비를 모두 사용
      if (width === 390 && ["/admin/campaigns", "/admin/templates", `${campaignUrl}/leads`].includes(path)) {
        const [table, first] = [await page.locator("table").boundingBox(), await page.locator("tbody tr").first().locator("td:visible").first().boundingBox()];
        expect(first!.width / table!.width, path).toBeGreaterThan(0.58);
      }
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}long-${width}-${paths.indexOf(path)}.png` });
    }
  }

  // 템플릿을 변경하는 창
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/campaigns/new?template=" + templateId);
  await page.getByLabel("캠페인 이름").fill(long("TEST_긴변경"));
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await page.getByRole("button", { name: "템플릿 변경" }).click();
  await expect(page.getByRole("radio").first()).toBeVisible();
  const dialog = page.getByRole("dialog");
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}long-dialog.png` });
});

test("완료 문구는 Enter로 줄을 바꾸고, 완료 문구와 신청자 이름에 넣은 태그는 글자로 표시됨", async ({ page, browser }) => {
  await loginAsAdmin(page);
  await createCampaignFrom(
    page,
    `TEST_완료 문구 ${Date.now()}`,
    `<form><label>이메일<input name="email" type="email" required></label><label>이름<input name="name"></label><button>신청</button></form>`,
  );
  const message = page.getByLabel("완료 문구");
  await message.fill("첫 줄");
  await message.press("End");
  await message.press("Enter");
  await message.pressSequentially("둘째 줄");
  await expect(message).toHaveValue("첫 줄\n둘째 줄");
  await expect(page.getByText("저장했습니다.")).toHaveCount(0);
  await message.fill(`첫 줄\n${ATTACK}`);
  // 다른 칸에서는 Enter로 저장
  await page.getByLabel("수집 목적").press("Enter");
  await expect(page.getByText("저장했습니다.")).toBeVisible();
  await page.getByRole("button", { name: "완료 화면" }).click();
  await expect(page.getByText(ATTACK).last()).toBeVisible();
  await publish(page);
  const url = await createLink(page, "X");

  const visitor = await openAsVisitor(browser, url);
  await formOf(visitor).getByLabel("이메일").fill("tag@example.com");
  await formOf(visitor).getByLabel("이름").fill(ATTACK);
  await privacy(visitor).check();
  await formOf(visitor).locator("button").click();
  const done = visitor.getByText("첫 줄");
  await expect(done).toHaveText(`첫 줄\n${ATTACK}`);
  await expect(done).toHaveCSS("white-space", "pre-line");
  await expect(visitor.locator("main img, main b, body[data-hacked]")).toHaveCount(0);

  await page.getByRole("link", { name: /^신청자/ }).click();
  await page.getByRole("button", { name: `${ATTACK} 신청 내용 보기` }).click();
  await expect(page.getByRole("dialog")).toContainText(ATTACK);
  await expect(page.locator("main img, main b, dialog img, dialog b, body[data-hacked]")).toHaveCount(0);
});
