import { expect, type Page, test } from "@playwright/test";
import { loginAsAdmin } from "./admin";

test.beforeEach(({ page }) => loginAsAdmin(page));

async function createCampaign(page: Page, name: string) {
  await page.goto("/admin/campaigns/new");
  await page.getByLabel("캠페인 이름").fill(name);
  await page.getByPlaceholder("템플릿이나 파일 이름 검색").fill("basic-template.html");
  await page.getByRole("radio", { name: "기본 템플릿" }).first().check();
  await expect(page.frameLocator('iframe[title="신청 폼 미리보기"]').getByRole("button", { name: "신청하기" })).toBeVisible();
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

test("캠페인을 만들고, 신청 폼을 설정해 공개하고, 채널별 링크를 만들 수 있음", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const name = `TEST_캠페인 ${Date.now()}`;
  await createCampaign(page, name);
  await expect(page.getByText("준비 중", { exact: true })).toBeVisible();

  await page.getByLabel("1번째 입력칸의 표시 이름").fill("받을 이메일");
  await page.getByLabel("자료 링크 (선택)").fill("https://example.com/guide");
  await expect(page.getByRole("button", { name: "공개하기" })).toBeDisabled();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("저장했습니다.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("1번째 입력칸의 표시 이름")).toHaveValue("받을 이메일");
  await expect(page.getByLabel("자료 링크 (선택)")).toHaveValue("https://example.com/guide");

  await page.getByRole("button", { name: "공개하기" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "공개하기" }).click();
  await expect(page.getByText("신청을 받기 시작했습니다.")).toBeVisible();
  await expect(page.getByText("공개", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "템플릿 변경" })).toBeHidden();
  await expect(page.getByLabel("받을 이메일 종류")).toBeDisabled();

  await page.getByRole("link", { name: "배포 링크" }).click();
  await page.getByRole("button", { name: "인스타그램 링크 만들기" }).click();
  const copyButton = page.getByRole("button", { name: "인스타그램 링크 복사" });
  await copyButton.click();
  await expect(copyButton).toHaveText("복사됨");
  await expect(copyButton).toHaveText("복사");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/\/f\/[0-9A-Za-z]{10}$/);
  expect(copied.startsWith(baseURL!)).toBe(true);
  await page.getByRole("button", { name: "유튜브 링크 만들기" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "유튜브" })).toContainText("/f/");
  const address = page.getByRole("listitem").filter({ hasText: "인스타그램" }).getByRole("link");
  await expect(address).toHaveAttribute("href", copied);
  const [opened] = await Promise.all([context.waitForEvent("page"), address.click()]);
  await expect(opened).toHaveURL(copied);
  await opened.close();

  await page.getByRole("link", { name: "캠페인", exact: true }).first().click();
  await page.getByPlaceholder("캠페인이나 템플릿 이름 검색").fill(name);
  await page.getByRole("button", { name: "공개", exact: true }).click();
  const row = page.getByRole("row", { name });
  await expect(row).toContainText("인스타그램");
  await expect(row).toContainText("유튜브");
  await page.getByRole("button", { name: "준비 중" }).click();
  await expect(page.getByText("조건에 맞는 캠페인이 없습니다")).toBeVisible();
});

test("캠페인 이름과 템플릿을 비우면 칸마다 안내하고, 고친 칸의 안내만 제거함", async ({ page }) => {
  await createCampaign(page, `TEST_선택할 템플릿 ${Date.now()}`);
  await page.goto("/admin/campaigns/new");
  await expect(page.getByRole("radio").first()).toBeVisible();
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  const [name, template] = [page.getByText("캠페인 이름을 입력해 주세요."), page.getByText("HTML 템플릿을 선택해 주세요.")];
  await expect(name).toBeVisible();
  await expect(template).toBeVisible();
  await expect(page.locator("#campaign-name")).toBeFocused();
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "err-create.png" });
  await page.locator("#campaign-name").fill("TEST_이름");
  await expect(name).toBeHidden();
  await expect(template).toBeVisible();
  await page.getByRole("radio").first().check();
  await expect(template).toBeHidden();
});

test("설정을 저장하지 못하면 휴대폰에서도 첫 번째 틀린 칸으로 이동하고, 고친 칸의 이유만 제거함", async ({ page }) => {
  await createCampaign(page, `TEST_틀린 칸 이동 ${Date.now()}`);
  await page.setViewportSize({ width: 390, height: 844 });
  const label = page.getByLabel("1번째 입력칸의 표시 이름");
  await label.fill("");
  await page.getByLabel("자료 링크 (선택)").fill("example.com");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(label).toBeFocused();
  await expect(label).toBeInViewport({ ratio: 1 });
  // 아래 막대의 두 버튼은 한 줄에 표시
  const [open, save] = [await page.getByRole("button", { name: "공개하기" }).boundingBox(), await page.getByRole("button", { name: "저장", exact: true }).boundingBox()];
  expect(open!.y).toBe(save!.y);
  const reasons = page.locator('[id$="-error"], [id$="-note"]').and(page.locator(".text-destructive"));
  await expect(reasons).toHaveCount(2);
  await expect(reasons.first()).toBeInViewport({ ratio: 1 });
  const [input, text] = [await label.boundingBox(), await reasons.first().boundingBox()];
  expect(text!.y - (input!.y + input!.height)).toBeLessThan(12);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "err-settings-m.png" });
  await label.fill("이메일");
  await expect(reasons).toHaveText(["자료 링크는 https://로 시작하는 주소로 입력해 주세요."]);
});

test("잘못된 설정은 이유를 표시하고, 입력한 내용을 유지함", async ({ page }) => {
  await createCampaign(page, `TEST_잘못된 설정 ${Date.now()}`);

  await page.getByLabel("자료 링크 (선택)").fill("example.com/guide");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("자료 링크는 https://로 시작하는 주소로 입력해 주세요.")).toBeVisible();
  await expect(page.getByLabel("자료 링크 (선택)")).toHaveValue("example.com/guide");
  await page.getByLabel("자료 링크 (선택)").fill("");

  await page.getByRole("checkbox", { name: "이메일 필수" }).uncheck();
  await expect(page.getByText("이메일이나 연락처 중 하나를 필수로 선택해야 신청을 받을 수 있습니다.")).toBeVisible();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("저장했습니다.")).toBeVisible();
  await expect(page.getByRole("button", { name: "공개하기" })).toBeDisabled();
});

test("저장하지 않고 이동하면 먼저 확인함", async ({ page }) => {
  await createCampaign(page, `TEST_이동 확인 ${Date.now()}`);
  await page.getByLabel("수집 목적").fill("바꾼 목적");

  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("link", { name: "배포 링크" }).click();
  await expect(page.getByLabel("수집 목적")).toHaveValue("바꾼 목적");

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("link", { name: "배포 링크" }).click();
  await expect(page.getByRole("heading", { name: "채널별 배포 링크" })).toBeVisible();
  await page.getByRole("link", { name: "신청 폼" }).click();
  await expect(page.getByLabel("수집 목적")).toHaveValue("무료 자료 제공 및 안내");
});

test("공개하기 전에 템플릿을 변경하면 입력칸이 새로 만들어지고, 이름을 수정할 수 있음", async ({ page }) => {
  const stamp = Date.now();
  await page.goto("/admin/templates/new");
  await page.locator("#html-file").setInputFiles("fixtures/guide-form.html");
  await page.getByLabel("템플릿 이름").fill(`TEST_바꿀 양식 ${stamp}`);
  await page.getByRole("button", { name: "등록", exact: true }).click();
  await expect(page.getByText("아직 사용한 캠페인이 없습니다.")).toBeVisible();

  await createCampaign(page, `TEST_템플릿 변경 ${stamp}`);
  await page.getByRole("button", { name: "템플릿 변경" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: `TEST_바꿀 양식 ${stamp}` }).check();
  await dialog.getByRole("button", { name: "변경", exact: true }).click();
  await expect(page.getByLabel("관심 있는 주제 종류")).toBeDisabled();
  await expect(page.getByText("콘텐츠 기획, 영상 편집, 광고 운영")).toBeVisible();

  await page.getByRole("button", { name: "이름 수정" }).click();
  await page.getByRole("textbox", { name: "캠페인 이름" }).fill(`TEST_새 이름 ${stamp}`);
  await page.getByRole("textbox", { name: "캠페인 이름" }).press("Enter");
  await expect(page.getByRole("heading", { name: `TEST_새 이름 ${stamp}`, level: 1 })).toBeVisible();
});

test("설정을 바꾸면 저장하기 전에도 미리보기에 표시됨", async ({ page }) => {
  // 닫힌 Shadow DOM은 테스트에서도 볼 수 없어 이 테스트에서만 열린 상태로 변경
  await page.addInitScript(() => {
    const attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (options) {
      return attach.call(this, { ...options, mode: "open" });
    };
  });
  await createCampaign(page, `TEST_미리보기 ${Date.now()}`);
  const preview = page.frameLocator('iframe[title="신청 폼 미리보기"]');
  const privacy = preview.getByRole("checkbox", { name: "개인정보 수집 및 이용 동의 (필수)" });
  await expect(privacy).toBeVisible();

  await page.getByLabel("1번째 입력칸의 표시 이름").fill("받을 <b>이메일</b>");
  await expect(preview.getByLabel("받을 <b>이메일</b>")).toBeVisible();
  await page.getByLabel("1번째 입력칸의 표시 이름").fill("받을 이메일");
  await page.getByRole("checkbox", { name: "이름 필수" }).check();
  await expect(preview.getByText("이름 (필수)")).toBeVisible();
  await page.getByRole("checkbox", { name: "이름 필수" }).uncheck();
  await expect(preview.getByText("이름 (필수)")).toBeHidden();

  await page.getByLabel("수집 목적").fill("가이드 제공");
  await page.getByLabel("보유 기간").selectOption("3년");
  await preview.getByText("자세히 보기").click();
  await expect(preview.getByText("가이드 제공")).toBeVisible();
  await expect(preview.getByText("받을 이메일, 이름, 연락처")).toBeVisible();
  await expect(preview.getByText("3년")).toBeVisible();
  const marketing = preview.getByRole("checkbox", { name: "광고성 정보 수신 동의 (선택)" });
  await expect(marketing).toBeVisible();
  await page.getByRole("checkbox", { name: "광고 수신 동의 받기" }).uncheck();
  await expect(marketing).toBeHidden();

  // 동의 영역은 입력칸과 신청 버튼 사이
  const top = async (locator: typeof privacy) => (await locator.boundingBox())!.y;
  expect(await top(privacy)).toBeGreaterThan(await top(preview.getByLabel("연락처")));
  expect(await top(privacy)).toBeLessThan(await top(preview.getByRole("button", { name: "신청하기" })));

  await page.getByLabel("완료 문구").fill("메일을 확인해 주세요.");
  await page.getByLabel("자료 링크 (선택)").fill("https://example.com/guide");
  await page.getByRole("button", { name: "완료 화면" }).click();
  await expect(page.getByRole("region", { name: "신청 완료" }).getByText("메일을 확인해 주세요.")).toBeVisible();
  await expect(page.getByRole("link", { name: "자료 받기" })).toHaveAttribute("href", "https://example.com/guide");
});

test("필수 표시는 HTML의 모양을 따라 모든 칸에 똑같이 표시됨", async ({ page }) => {
  const name = `TEST_필수 표시 ${Date.now()}`;
  const html = `<!doctype html><html><head><title>${name}</title><style>.req{display:inline-block;color:rgb(200,0,0);font-size:12px}</style></head><body><form>
    <label for="email">이메일 <span class="req">(필수)</span></label><input id="email" name="email" type="email" required>
    <label for="name">이름 (필수)</label><input id="name" name="name" required>
    <label for="memo">메모</label><input id="memo" name="memo">
    <button type="submit">신청하기</button></form></body></html>`;
  await page.goto("/admin/templates/new");
  await page.locator("input[type=file]").setInputFiles({ name: "TEST_required.html", mimeType: "text/html", buffer: Buffer.from(html) });
  await page.getByRole("button", { name: "등록", exact: true }).click();
  await page.getByRole("link", { name: "캠페인 만들기" }).click();
  await page.getByLabel("캠페인 이름").fill(name);
  await page.getByRole("button", { name: "만들기", exact: true }).click();

  const marks = page.frameLocator('iframe[title="신청 폼 미리보기"]').locator(".req:visible");
  await expect(marks).toHaveText(["(필수)", "(필수)"]);
  await page.getByRole("checkbox", { name: "메모 필수" }).check();
  await page.getByLabel("3번째 입력칸의 표시 이름").fill("남길 말");
  await expect(marks).toHaveText(["(필수)", "(필수)", "(필수)"]);
  for (const mark of await marks.all()) await expect(mark).toHaveCSS("color", "rgb(200, 0, 0)");
  await page.getByRole("checkbox", { name: "이메일 필수" }).uncheck();
  await expect(marks).toHaveText(["(필수)", "(필수)"]);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "s8-req.png" });
});

test("완료 화면은 신청 폼의 색을 따르고, 등록한 HTML이 보낸 다른 값은 무시함", async ({ page }) => {
  const name = `TEST_완료 화면 ${Date.now()}`;
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>${name}</title><style>
    body{margin:0;min-height:100vh;padding:24px;box-sizing:border-box;background:linear-gradient(135deg,rgb(237,226,250),rgb(255,255,255));font-family:sans-serif}
    form{padding:20px;border-radius:16px;background:rgb(200,162,232)} input{display:block;width:90%;height:40px;margin:8px 0}
    button{width:100%;height:48px;border:0;background:rgb(74,20,140);color:rgb(255,255,255)}</style></head><body><form>
    <label>이메일<input name="email" type="email" required></label><button type="submit">신청하기</button></form>
    <script>setInterval(() => parent.postMessage({ type: "leadmagnet:theme", page: "url(https://attacker.example.com/)", card: [0, 0, 999], button: [0, 0, 0], buttonText: [0, 0, 0], message: "가짜 문구" }, "*"), 100)</script>
    </body></html>`;
  await page.goto("/admin/templates/new");
  await page.locator("input[type=file]").setInputFiles({ name: "TEST_theme.html", mimeType: "text/html", buffer: Buffer.from(html) });
  await page.getByRole("button", { name: "등록", exact: true }).click();
  await page.getByRole("link", { name: "캠페인 만들기" }).click();
  await page.getByLabel("캠페인 이름").fill(name);
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await page.getByLabel("자료 링크 (선택)").fill("https://example.com/guide");
  await expect(page.frameLocator('iframe[title="신청 폼 미리보기"]').getByRole("button", { name: "신청하기" })).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "s9-form.png" });
  await page.getByRole("button", { name: "완료 화면" }).click();

  const completion = page.getByRole("region", { name: "신청 완료" });
  await expect(completion).toHaveCSS("background-color", "rgb(200, 162, 232)");
  await expect(completion).toHaveCSS("color", "rgb(23, 25, 29)");
  await expect(completion.locator("..")).toHaveCSS("background-color", "rgb(237, 226, 250)");
  const resource = completion.getByRole("link", { name: "자료 받기" });
  await expect(resource).toHaveCSS("background-color", "rgb(74, 20, 140)");
  await expect(resource).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(page.getByText("가짜 문구")).toHaveCount(0);
  if (process.env.SHOT) {
    await page.screenshot({ path: process.env.SHOT + "s9-done.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await completion.scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.SHOT + "s9-done-m.png" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
