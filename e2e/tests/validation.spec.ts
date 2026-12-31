import { expect, type Locator, type Page, test } from "@playwright/test";
import { createCampaignFrom, createLink, loginAsAdmin, publish } from "./admin";
import { formOf, openAsVisitor, privacy } from "./visitor";

const PRIVACY = "개인정보 수집 및 이용에 동의해 주세요.";
const FORM = `<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>TEST_검사</title>
  <style>body{margin:0;padding:24px;font-family:sans-serif}p,div{color:lime!important;display:none!important}
  main div{display:block!important}main .row{display:flex!important;gap:8px}.row input{flex:1;min-width:0}
  .f{display:block;margin-bottom:16px}.f>input,.f>select,.f>textarea{display:block;width:100%;height:44px;box-sizing:border-box}</style></head>
  <body><main><form>
  <label class="f">이메일<input name="email" type="email" required></label>
  <label class="f">연락처<input name="phone" type="tel"></label>
  <label class="f">이름<input name="name" required style="border:2px solid rgb(0, 0, 255)!important"></label>
  <label class="f">직업<select name="job"><option value="">선택</option><option>학생</option></select></label>
  <fieldset class="f"><legend>요일</legend><label><input type="radio" name="day" value="화" required>화</label><label><input type="radio" name="day" value="목" required>목</label></fieldset>
  <fieldset class="f"><legend>관심</legend><label><input type="checkbox" name="like" value="1">기획</label><label><input type="checkbox" name="like" value="2">편집</label></fieldset>
  <label class="f">회사<input name="company"></label>
  <label class="f">질문<textarea name="question"></textarea></label>
  <label class="f">나이<input name="age" type="number" min="10"></label>
  <label class="f">희망일<input name="date" type="date"></label>
  <label class="f">홈페이지<input name="site" type="url"></label>
  <div class="row"><input name="city" placeholder="시"><input name="town" placeholder="동"></div>
  <button>신청</button></form></main></body></html>`;

const reason = (page: Page, text: string) => formOf(page).getByText(text, { exact: true });

test("틀린 칸은 모두 칸 바로 아래에 이유를 표시하고, 고친 칸의 이유만 사라짐", async ({ page, browser }) => {
  await loginAsAdmin(page);
  await createCampaignFrom(page, `TEST_검사 ${Date.now()}`, FORM);
  for (const label of ["직업", "관심", "시", "동"]) await page.getByRole("checkbox", { name: `${label} 필수`, exact: true }).check();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("저장했습니다.")).toBeVisible();
  await publish(page);
  const url = await createLink(page, "X");

  const visitor = await openAsVisitor(browser, url);
  const sent: unknown[] = [];
  await visitor.route("**/submissions", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { alreadySubmitted: false, completionMessage: "완료", resourceUrl: null } });
  });
  const form = formOf(visitor);
  const button = form.locator("button");

  // 비운 칸과 동의를 한 번에 안내하고 첫 번째 칸으로 이동
  await button.click();
  await expect(reason(visitor, "입력해 주세요.")).toHaveCount(2);
  await expect(reason(visitor, "선택해 주세요.")).toHaveCount(2);
  await expect(reason(visitor, "하나 이상 선택해 주세요.")).toHaveCount(1);
  await expect(reason(visitor, PRIVACY)).toBeVisible();
  await expect(form.getByLabel("이메일")).toBeFocused();
  await expect(form.getByLabel("이메일")).toHaveAttribute("aria-description", "입력해 주세요.");
  // 가로로 놓인 칸은 줄 아래에 칸 이름과 함께 표시하고, 배치는 유지
  await expect(reason(visitor, "시: 입력해 주세요.")).toBeVisible();
  await expect(reason(visitor, "동: 입력해 주세요.")).toBeVisible();
  const [city, town] = [await form.getByPlaceholder("시").boundingBox(), await form.getByPlaceholder("동").boundingBox()];
  expect(city!.y).toBe(town!.y);
  // 등록한 HTML의 스타일은 적용되지 않고, 바로 아래에 표시
  const first = reason(visitor, "입력해 주세요.").first();
  await expect(first).toHaveCSS("color", "rgb(209, 26, 26)");
  const [input, text] = [await form.getByLabel("이메일").boundingBox(), await first.boundingBox()];
  expect(text!.y - (input!.y + input!.height)).toBeGreaterThanOrEqual(0);
  expect(text!.y - (input!.y + input!.height)).toBeLessThan(12);
  expect(await visitor.frames()[1].evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // 틀린 칸의 테두리만 빨간색으로 표시
  for (const label of ["이메일", "이름", "직업"]) await expect(form.getByLabel(label)).toHaveCSS("border-top-color", "rgb(209, 26, 26)");
  await expect(form.getByLabel("회사")).not.toHaveCSS("border-top-color", "rgb(209, 26, 26)");
  if (process.env.SHOT) await visitor.screenshot({ path: process.env.SHOT + "err-form-fields.png" });

  // 고친 칸의 이유와 테두리만 제거하고, 등록한 HTML의 테두리로 되돌림
  await form.getByLabel("이메일").fill("a@b");
  await expect(reason(visitor, "입력해 주세요.")).toHaveCount(1);
  await form.getByLabel("편집").check();
  await expect(reason(visitor, "하나 이상 선택해 주세요.")).toHaveCount(0);
  await privacy(visitor).check();
  await expect(reason(visitor, PRIVACY)).toBeHidden();

  // 형식과 길이
  await form.getByLabel("연락처").fill("123");
  await form.getByLabel("이름").fill("가".repeat(101));
  await expect(form.getByLabel("이름")).toHaveCSS("border-top-color", "rgb(0, 0, 255)");
  await form.getByLabel("직업").selectOption("학생");
  await form.getByLabel("화", { exact: true }).check();
  await form.getByLabel("회사").fill("가".repeat(5001));
  await form.getByLabel("질문").fill("가".repeat(2001));
  await form.getByLabel("나이").focus();
  await visitor.keyboard.type("e");
  await form.getByLabel("희망일").focus();
  await visitor.keyboard.type("2026");
  await form.getByLabel("홈페이지").fill("example");
  await form.getByPlaceholder("시").fill("서울");
  await form.getByPlaceholder("동").fill("역삼");
  await button.click();
  for (const message of [
    "이메일 형식이 올바르지 않습니다. 예: name@example.com",
    "연락처 형식이 올바르지 않습니다. 예: 010-1234-5678",
    "100자까지 입력할 수 있습니다.",
    "500자까지 입력할 수 있습니다.",
    "2000자까지 입력할 수 있습니다.",
    "숫자로 입력해 주세요.",
    "날짜를 끝까지 입력해 주세요.",
    "주소 형식이 올바르지 않습니다. 예: https://example.com",
  ]) {
    await expect(reason(visitor, message)).toHaveCount(1);
  }
  await expect(button).toBeEnabled();
  await expect(form.getByLabel("회사")).toHaveValue("가".repeat(5001));

  // HTML에 직접 넣은 조건은 브라우저가 알려 주는 이유 그대로 표시
  await form.getByLabel("나이").fill("5");
  await button.click();
  const native = await form.getByLabel("나이").evaluate((el: HTMLInputElement) => el.validationMessage);
  expect(native).toContain("10");
  await expect(reason(visitor, native)).toBeVisible();
  expect(sent).toEqual([]);

  await form.getByLabel("이메일").fill("ok@example.com");
  await form.getByLabel("연락처").fill("+82 10-1234-5678");
  await form.getByLabel("이름").fill("홍길동");
  await form.getByLabel("회사").fill("");
  await form.getByLabel("질문").fill("");
  await form.getByLabel("나이").fill("20");
  await form.getByLabel("희망일").fill("2026-12-31");
  await form.getByLabel("홈페이지").fill("https://example.com");
  await button.click();
  await expect(visitor.getByRole("heading", { name: "신청이 완료되었습니다" })).toBeVisible();
  expect(sent).toHaveLength(1);
});

test("서버가 거절한 값도 칸 아래에 표시하고, 인터넷이 끊기면 바로 안내한 뒤 다시 신청할 수 있음", async ({ page, browser }) => {
  await loginAsAdmin(page);
  const html = `<form><div id="card"><h1>제목</h1><p>설명</p><div><label for="email">이메일</label><input id="email" name="email" type="email" required></div><label style="display:none">코드<input name="code"></label></div><button>신청</button></form>`;
  await createCampaignFrom(page, `TEST_연결 ${Date.now()}`, html);

  // 관리자 화면
  await page.getByLabel("수집 목적").fill("새 목적");
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.")).toBeInViewport({ ratio: 1 });
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "err-admin-top.png" });
  await expect(page.getByLabel("수집 목적")).toHaveValue("새 목적");
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("저장했습니다.")).toBeVisible();
  await publish(page);
  const url = await createLink(page, "X");

  const visitor = await openAsVisitor(browser, url);
  const form = formOf(visitor);
  const button = form.locator("button");
  await form.getByLabel("이메일").fill("offline@example.com");
  await privacy(visitor).check();
  await visitor.context().setOffline(true);
  await button.click();
  const alert = form.getByRole("alert");
  await expect(alert).toHaveText("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.");
  // 제목과 설명 아래, 첫 번째 칸의 이름 위에 표시
  await expect(alert).toBeInViewport({ ratio: 1 });
  const top = async (target: Locator) => (await target.boundingBox())!.y;
  expect(await top(alert)).toBeGreaterThan(await top(form.getByText("설명")));
  expect(await top(alert)).toBeLessThan(await top(form.getByText("이메일", { exact: false }).first()));
  if (process.env.SHOT) await visitor.screenshot({ path: process.env.SHOT + "err-form-top.png" });
  await expect(button).toBeEnabled();
  await expect(form.getByLabel("이메일")).toHaveValue("offline@example.com");
  // 제목과 칸이 가로로 나란히 있으면 배치가 깨지지 않도록 맨 위에 표시
  await form.locator("#card").evaluate((el) => (el.style.display = "flex"));
  await button.click();
  await expect.poll(async () => (await top(alert)) < (await top(form.getByText("제목")))).toBe(true);
  await form.locator("#card").evaluate((el) => (el.style.display = ""));
  await visitor.context().setOffline(false);

  await visitor.route("**/submissions", (route) =>
    route.fulfill({
      status: 400,
      json: { code: "INVALID_INPUT", message: "입력한 내용을 확인해 주세요.", fieldErrors: { email: "서버의 이유", code: "숨겨진 칸의 이유" } },
    }),
  );
  await button.click();
  await expect(reason(visitor, "서버의 이유")).toBeVisible();
  await expect(alert).toHaveText("코드: 숨겨진 칸의 이유");
  await expect(form.getByLabel("이메일")).toBeFocused();
  await visitor.unroute("**/submissions");
  await form.getByLabel("이메일").fill("online@example.com");
  await button.click();
  await expect(visitor.getByRole("heading", { name: "신청이 완료되었습니다" })).toBeVisible();
});
