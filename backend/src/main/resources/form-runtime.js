// 등록한 HTML을 신청 폼으로 표시할 때 함께 넣는 스크립트. 격리된 iframe 안에서 실행
// 화면이 보낸 캠페인 설정으로 제목, 설명, 버튼 문구, 표시 이름, 필수 여부를 바꾸고, 신청 버튼 위에 개인정보 동의 영역을 표시
// 신청 버튼을 누르면 입력한 값을 모아 화면에 전달하고, 완료 화면이 같은 분위기로 보이도록 폼의 색도 전달
(() => {
  "use strict";
  document.currentScript.remove();
  const INPUTS = "input:not([type=submit],[type=button],[type=reset],[type=image],[type=hidden]),select,textarea";
  const MARK = "[(\\[]?\\s*(?:필수|선택|required|optional|\\*)\\s*[)\\]]?";
  const MARK_ONLY = new RegExp(`^${MARK}$`, "i");
  const MARK_SUFFIX = /\s*(?:[(\[]\s*(?:필수|선택|required|optional)\s*[)\]]|\*+)\s*$/i;
  const OPTIONAL = /선택|optional/i;
  const ERROR_COLOR = "#d11a1a";
  const ERROR_FONT = 'font: 600 14px/1.5 "Apple SD Gothic Neo", "Malgun Gothic", sans-serif; word-break: keep-all; overflow-wrap: anywhere;';
  /** 가운데 느낌표는 바탕색이 비치는 구멍이라 어떤 배경에서도 보임 */
  const ERROR_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="flex: none; margin-top: 2px"><path fill-rule="evenodd" d="M12 2 1 21h22zM11 9h2v6h-2zM11 16.5h2v2h-2z"/></svg>';
  // 서버의 AnswerReader와 같은 기준. 한 번에 모두 안내하려고 신청하기 전에도 확인하고, 저장할 때는 서버가 다시 검사
  const EMAIL = /^[^\s@<>(),;:"]+@[^\s@.<>(),;:"]+(\.[^\s@.<>(),;:"]+)+$/;
  const PHONE = /^\+?[0-9() .-]+$/;
  const NUMBER = /^-?\d+(\.\d+)?$/;
  const MAX_EMAIL = 254;
  const MAX_NAME = 100;
  const MAX_TEXT = 500;
  const MAX_TEXTAREA = 2000;

  let form;
  let button;
  let settings;
  let sending = false;
  let consent;
  /** 칸과 관계없는 오류 상자. 등록한 HTML의 배치에 영향을 주지 않도록 오류가 있을 때만 폼에 추가 */
  let notice;
  const labels = new Map();
  /** 오류를 표시한 칸. 칸을 고치거나 다시 신청하면 제거 */
  const marked = new Map();
  /** 캠페인마다 바꾸는 문구의 태그와 원래 내용 */
  const texts = new Map();
  /** 모든 칸에 똑같이 쓸 표시. HTML에 있는 표시의 모양을 따르고, 없으면 필수만 글자로 표시 */
  let requiredMark;
  let optionalMark;

  function start() {
    form = [...document.querySelectorAll("form")].find((candidate) => candidate.querySelector(INPUTS));
    if (!form) return false;
    button = findButton();
    ["title", "description", "button"].forEach(rememberText);
    consent = createConsent();
    notice = createNotice();
    return true;
  }

  /** 신청 버튼. submit 버튼이 없으면 마지막 버튼을 사용하고, 버튼이 없으면 추가 */
  function findButton() {
    const buttons = [...form.elements, ...form.querySelectorAll("input[type=image]")].filter((el) => ["submit", "image", "button"].includes(el.type));
    const found = buttons.find((el) => el.type !== "button") ?? buttons.at(-1);
    if (found) return found;
    const added = document.createElement("button");
    added.type = "submit";
    added.textContent = "신청하기";
    form.append(added);
    return added;
  }

  /** 서버의 HtmlAnalyzer와 같은 기준. 입력칸이나 버튼을 감싼 표시는 바꾸면 함께 사라지므로 제외 */
  function rememberText(name) {
    const element = document.querySelector(`[data-edit="${name}"]`);
    if (!element || element.querySelector("form,input,select,textarea,button")) return;
    texts.set(name, { element, original: element.tagName === "INPUT" ? element.value : [...element.childNodes] });
  }

  /** 태그를 넣어도 실행되지 않도록 글자로만 넣고, 줄바꿈만 br로 표시. 값이 없으면 원래 내용으로 복원 */
  function applyTexts() {
    texts.forEach(({ element, original }, name) => {
      // 신청하는 동안의 버튼 문구는 유지하고, 끝난 뒤 다시 적용
      if (sending && element === button) return;
      const text = settings.texts[name];
      if (element.tagName === "INPUT") element.value = text ?? original;
      else if (text) element.replaceChildren(...text.split("\n").flatMap((line, i) => (i === 0 ? [line] : [document.createElement("br"), line])));
      else element.replaceChildren(...original);
    });
  }

  const inputsOf = (key) => [...form.querySelectorAll(INPUTS)].filter((input) => (input.getAttribute("name") ?? "").trim() === key);

  /** 서버의 HtmlAnalyzer와 같은 순서로 이름이 적힌 태그를 찾음 */
  function labelOf(inputs) {
    const first = inputs[0];
    if (first.type === "radio" || first.type === "checkbox") {
      const legend = first.closest("fieldset")?.querySelector("legend");
      if (legend?.textContent.trim()) return legend;
      if (inputs.length > 1) return null;
    }
    return first.closest("label") ?? (first.id ? document.querySelector(`label[for="${CSS.escape(first.id)}"]`) : null);
  }

  /** 여러 번 바꿔도 원래 모양에서 다시 시작하도록 처음 상태를 기억 */
  function remember(key) {
    const inputs = inputsOf(key);
    if (inputs.length === 0) return null;
    const holder = labelOf(inputs);
    const marks = holder ? [...holder.querySelectorAll("*")].filter((el) => MARK_ONLY.test(el.textContent.trim())) : [];
    const texts = [];
    if (holder) {
      const walker = document.createTreeWalker(holder, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const skipped = node.parentElement.closest("select,textarea,script,style") || marks.some((mark) => mark.contains(node));
        if (node.data.trim() && !skipped) texts.push({ node, original: node.data });
      }
    }
    return { inputs, marks, texts, styled: holder !== null && hasStyledMark(holder), placeholder: inputs[0].getAttribute("placeholder") };
  }

  /** CSS의 ::before, ::after로 붙인 필수 표시. 글자로 또 붙이지 않도록 확인 */
  function hasStyledMark(holder) {
    return [holder, ...holder.querySelectorAll("*")].some((el) =>
      ["::before", "::after"].some((pseudo) => MARK_ONLY.test(getComputedStyle(el, pseudo).content.replace(/^"|"$/g, "").trim())),
    );
  }

  function findMark(optional) {
    const saved = [...labels.values()].filter(Boolean);
    const element = saved.flatMap(({ marks }) => marks).find((mark) => OPTIONAL.test(mark.textContent) === optional);
    if (element) {
      const copy = element.cloneNode(true);
      copy.removeAttribute("id");
      return copy;
    }
    const text = saved
      .flatMap(({ texts }) => texts.map(({ original }) => original.match(MARK_SUFFIX)?.[0].trim()))
      .find((mark) => mark && OPTIONAL.test(mark) === optional);
    if (!text && optional) return null;
    const span = document.createElement("span");
    span.textContent = text ?? "(필수)";
    return span;
  }

  function applyField({ key, label, originalLabel, required }) {
    const saved = labels.get(key);
    if (!saved) return;
    const renamed = label !== originalLabel;

    saved.added?.remove();
    saved.added = null;
    saved.texts.forEach(({ node, original }, i) => {
      const suffix = original.match(MARK_SUFFIX)?.[0] ?? original.match(/\s*$/)[0];
      const name = original.slice(0, original.length - suffix.length);
      node.data = (!renamed ? name : i === 0 ? original.match(/^\s*/)[0] + label : "") + (/\s/.test(suffix) ? " " : "");
    });
    // HTML의 CSS가 hidden 속성보다 우선할 수 있어 important로 숨김
    saved.marks.forEach((mark) => mark.style.setProperty("display", "none", "important"));
    const mark = required ? requiredMark : optionalMark;
    if (mark && saved.texts.length > 0 && !saved.styled) {
      saved.added = mark.cloneNode(true);
      if (saved.marks.length > 0) {
        saved.marks[0].before(saved.added);
      } else {
        const last = saved.texts.at(-1).node;
        last.data = last.data.trimEnd() + " ";
        last.after(saved.added);
      }
    }
    if (saved.texts.length === 0) {
      // 이름이 입력칸 안에만 있는 HTML
      if (renamed) saved.inputs[0].setAttribute("placeholder", label);
      else if (saved.placeholder !== null) saved.inputs[0].setAttribute("placeholder", saved.placeholder);
      else saved.inputs[0].removeAttribute("placeholder");
    }
    // 여러 개 선택은 required를 붙이면 모두 선택해야 하므로 제외
    const each = saved.inputs[0].type !== "checkbox" || saved.inputs.length === 1;
    saved.inputs.forEach((input) => (input.required = required && each));
  }

  /** 등록한 HTML의 스타일과 스크립트가 닿지 않도록 닫힌 Shadow DOM 사용 */
  function createHost(margin) {
    const host = document.createElement("div");
    const styles = { all: "initial", display: "block", width: "100%", "box-sizing": "border-box", margin, flex: "0 0 100%", "grid-column": "1 / -1" };
    for (const [name, value] of Object.entries(styles)) host.style.setProperty(name, value, "important");
    return { host, root: host.attachShadow({ mode: "closed" }) };
  }

  function createConsent() {
    const { host, root } = createHost("16px 0");
    // 바뀌지 않는 틀. 설정 값은 아래에서 글자로만 넣음
    root.innerHTML = `
      <style>
        section { padding: 14px 16px; border: 1px solid #d4d7dd; border-radius: 12px; background: #fff; color: #17191d; font: 14px/1.6 "Apple SD Gothic Neo", "Malgun Gothic", sans-serif; text-align: left; word-break: keep-all; overflow-wrap: anywhere; }
        label { display: flex; gap: 9px; align-items: flex-start; font-weight: 600; cursor: pointer; }
        input { flex: none; width: 18px; height: 18px; margin: 2px 0 0; accent-color: #17191d; }
        details { margin: 4px 0 0 27px; color: #5d626b; font-size: 13px; }
        summary { cursor: pointer; }
        dl { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; margin: 8px 0 0; }
        dt { font-weight: 600; } dd { margin: 0; } p { margin: 8px 0 0; }
        .marketing { margin-top: 10px; padding-top: 10px; border-top: 1px solid #eceef1; }
        #privacy-error { display: flex; gap: 6px; margin: 6px 0 8px 27px; color: ${ERROR_COLOR}; ${ERROR_FONT} }
        section:has(#privacy-error:not([hidden])) { border-color: ${ERROR_COLOR}; }
        [hidden], #privacy-error[hidden] { display: none; }
      </style>
      <section aria-label="개인정보 동의">
        <label><input type="checkbox" id="privacy" aria-describedby="privacy-error">개인정보 수집 및 이용 동의 (필수)</label>
        <p id="privacy-error" hidden>${ERROR_ICON}<span></span></p>
        <details>
          <summary>자세히 보기</summary>
          <dl><dt>목적</dt><dd id="purpose"></dd><dt>항목</dt><dd id="items"></dd><dt>보유 기간</dt><dd id="retention"></dd></dl>
          <p>동의를 거부할 수 있으며, 거부하면 신청할 수 없습니다.</p>
        </details>
        <label class="marketing"><input type="checkbox" id="marketing">광고성 정보 수신 동의 (선택)</label>
      </section>`;

    root.getElementById("privacy").addEventListener("change", () => markConsent(""));
    if (form.contains(button)) {
      // 버튼만 감싼 태그가 있으면 그 앞에 표시
      let place = button;
      while (place.parentElement !== form && !place.parentElement.querySelector(INPUTS)) place = place.parentElement;
      place.before(host);
    } else {
      form.append(host);
    }
    return root;
  }

  function createNotice() {
    const { host, root } = createHost("0 0 16px");
    root.innerHTML = `
      <style>
        div { display: flex; gap: 8px; padding: 12px 16px; border: 1px solid ${ERROR_COLOR}; border-radius: 12px; background: #fdf1f0; color: ${ERROR_COLOR}; text-align: left; white-space: pre-line; ${ERROR_FONT} }
      </style>
      <div role="alert">${ERROR_ICON}<span></span></div>`;
    return { host, text: root.querySelector("span") };
  }

  /** 아래에 깔린 색 위에 배경색을 칠한 결과. 그라데이션은 첫 번째 색 사용 */
  function paint(under, element) {
    const { backgroundColor, backgroundImage } = getComputedStyle(element);
    const gradient = backgroundImage.includes("gradient(") ? backgroundImage.match(/(?:rgba?|oklch|oklab|lch|lab|color)\([^()]*\)/)?.[0] : null;
    return [backgroundColor, gradient].filter(Boolean).reduce(mix, under);
  }

  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  function mix(under, color) {
    for (const fill of [`rgb(${under})`, color]) {
      context.fillStyle = fill;
      context.fillRect(0, 0, 1, 1);
    }
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }

  function sendTheme() {
    let page = [document.documentElement, document.body].reduce(paint, [255, 255, 255]);
    let card = page;
    const parents = [];
    for (let el = form; el && el !== document.body; el = el.parentElement) parents.unshift(el);
    for (const el of parents) {
      const { width, height } = el.getBoundingClientRect();
      card = paint(card, el);
      // 화면을 가득 채운 태그의 색은 카드가 아니라 바탕색
      if (width >= innerWidth - 1 && height >= innerHeight * 0.9) page = card;
    }
    const buttonColor = paint(card, button);
    const buttonText = mix(buttonColor, getComputedStyle(button).color);
    // 격리된 iframe은 부모의 주소를 알 수 없어 대상을 *로 지정. 색만 전달
    parent.postMessage({ type: "leadmagnet:theme", page, card, button: buttonColor, buttonText }, "*");
  }

  function apply(next) {
    if (!form && !start()) return;
    settings = next;
    if (labels.size === 0) {
      settings.fields.forEach(({ key }) => labels.set(key, remember(key)));
      requiredMark = findMark(false);
      optionalMark = findMark(true);
      sendTheme();
    }
    applyTexts();
    settings.fields.forEach(applyField);
    consent.getElementById("purpose").textContent = settings.purpose;
    consent.getElementById("items").textContent = settings.fields.map((field) => field.label).join(", ");
    consent.getElementById("retention").textContent = settings.retention;
    consent.querySelector(".marketing").hidden = !settings.marketing;
  }

  const isChecked = (id) => consent.getElementById(id).checked;

  /** 입력칸의 name마다 고르거나 입력한 값의 목록 */
  function collect() {
    const valuesOf = (input) => {
      if (input.type === "radio" || input.type === "checkbox") return input.checked ? [input.value] : [];
      if (input.tagName === "SELECT") return [...input.selectedOptions].map((option) => option.value);
      return [input.value];
    };
    return Object.fromEntries(settings.fields.map(({ key }) => [key, inputsOf(key).flatMap(valuesOf).filter((value) => value.trim())]));
  }

  /** 칸과 관계없는 안내. 제목 아래, 첫 번째 칸 위에 표시 */
  function showError(message) {
    notice.host.remove();
    notice.text.textContent = message;
    if (!message) return;
    const first = firstField();
    if (first) first.before(notice.host);
    else form.prepend(notice.host);
  }

  /** 첫 번째 칸을 이름까지 감싼 태그. 제목과 가로로 나란히 있으면 사이에 넣을 수 없어 null */
  function firstField() {
    const input = [...form.querySelectorAll(INPUTS)].find((el) => el.getClientRects().length > 0);
    if (!input) return null;
    const label = labelOf([input]);
    let spot = label && form.contains(label) && label.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING ? label : input;
    const titles = [...form.querySelectorAll('h1,h2,h3,[data-edit="title"],[data-edit="description"]')].filter(
      (el) => el.getClientRects().length > 0 && el.compareDocumentPosition(spot) === Node.DOCUMENT_POSITION_FOLLOWING,
    );
    const box = input.getBoundingClientRect();
    if (titles.some((el) => el.getBoundingClientRect().bottom > box.top)) return null;
    while (spot.parentElement !== form && !titles.some((el) => spot.parentElement.contains(el))) spot = spot.parentElement;
    return spot;
  }

  function markConsent(message) {
    const element = consent.getElementById("privacy-error");
    element.querySelector("span").textContent = message;
    element.hidden = !message;
  }

  /** 칸에 입력한 값이 잘못된 이유. 문제가 없으면 빈 문자열 */
  function reasonOf({ key, kind, required }, values) {
    const inputs = inputsOf(key);
    if (inputs.length === 0) return "";
    const { type } = inputs[0];
    const group = type === "checkbox" || type === "radio";
    if (inputs.some((input) => input.validity.badInput)) {
      return type === "number" ? "숫자로 입력해 주세요." : type === "time" ? "시간을 끝까지 입력해 주세요." : "날짜를 끝까지 입력해 주세요.";
    }
    if (required && values.length === 0) {
      if ((type === "checkbox" && inputs.length > 1) || type === "select-multiple") return "하나 이상 선택해 주세요.";
      return group || type === "select-one" ? "선택해 주세요." : "입력해 주세요.";
    }
    const reason = group || type.startsWith("select") || values.length === 0 ? "" : textReason(kind, type, values[0].trim());
    if (reason) return reason;
    if (inputs.some((input) => input.validity.typeMismatch)) return "주소 형식이 올바르지 않습니다. 예: https://example.com";
    // min, max, pattern처럼 HTML에 직접 넣은 조건은 브라우저가 알려 주는 이유 사용
    return inputs.find((input) => !input.validity.valid)?.validationMessage ?? "";
  }

  function textReason(kind, type, value) {
    if (kind === "PHONE") {
      const numbers = value.replace(/\D/g, "");
      const digits = value.startsWith("+82") ? numbers.replace(/^820*/, "0") : numbers;
      return PHONE.test(value) && digits.length >= 8 && digits.length <= 15 ? "" : "연락처 형식이 올바르지 않습니다. 예: 010-1234-5678";
    }
    if (kind === "EMAIL" || (kind === "ETC" && type === "email")) {
      return value.length <= MAX_EMAIL && EMAIL.test(value) ? "" : "이메일 형식이 올바르지 않습니다. 예: name@example.com";
    }
    const max = kind === "NAME" ? MAX_NAME : type === "textarea" ? MAX_TEXTAREA : MAX_TEXT;
    if (value.length > max) return `${max}자까지 입력할 수 있습니다.`;
    return kind === "ETC" && (type === "number" || type === "range") && !NUMBER.test(value) ? "숫자로 입력해 주세요." : "";
  }

  /**
   * 오류를 넣을 위치. 이 태그 바로 뒤에 표시
   * 입력칸이 가로로 놓여 있으면 배치가 깨지지 않도록 줄 전체의 아래에 표시하고, 여러 칸이 함께 있으면 칸 이름을 붙임
   */
  function placeOf(inputs) {
    const last = inputs.at(-1);
    const next = last.nextElementSibling;
    let spot = last;
    if (last.type === "radio" || last.type === "checkbox") spot = last.closest("label") ?? last;
    if (spot === last && last.id && next?.tagName === "LABEL" && next.htmlFor === last.id) spot = next;
    let shared = false;
    const top = last.getBoundingClientRect();
    const besides = (other) => {
      const box = other.getBoundingClientRect();
      return !inputs.includes(other) && box.height > 0 && box.top < top.bottom && box.bottom > top.top;
    };
    for (let row = spot.parentElement; row !== form && form.contains(row); row = row.parentElement) {
      const { display, flexDirection, gridTemplateColumns } = getComputedStyle(row);
      const flexRow = display.includes("flex") && flexDirection.startsWith("row");
      const columns = display.includes("grid") && gridTemplateColumns.split(" ").length > 1;
      if (!flexRow && !columns) break;
      const others = [...row.querySelectorAll(INPUTS)].filter((other) => !inputs.includes(other));
      if (others.some(besides)) shared = true;
      else if (columns && others.length > 0) break;
      spot = row;
    }
    return { spot, shared };
  }

  /** 어두운 바탕에서도 읽히는 빨강 */
  function errorColor(element) {
    const parents = [];
    for (let el = element.parentElement; el; el = el.parentElement) parents.unshift(el);
    const [r, g, b] = parents.reduce(paint, [255, 255, 255]);
    return r * 0.299 + g * 0.587 + b * 0.114 < 128 ? "#ffb4ab" : ERROR_COLOR;
  }

  /** 칸 바로 아래에 빨간 글씨로 이유 표시. 브라우저의 말풍선은 글씨를 가려 사용하지 않음. 표시할 자리가 없으면 false */
  function mark({ key, label }, message) {
    const inputs = inputsOf(key);
    if (inputs.length === 0) return false;
    const { spot, shared } = placeOf(inputs);
    const { host, root } = createHost("6px 0 0");
    const text = document.createElement("p");
    text.style.cssText = `display: flex; gap: 6px; margin: 0; text-align: left; ${ERROR_FONT}`;
    text.style.color = errorColor(spot);
    text.innerHTML = `${ERROR_ICON}<span></span>`;
    text.querySelector("span").textContent = shared ? `${label}: ${message}` : message;
    root.append(text);
    // 같은 줄에 있는 칸은 칸 순서대로 표시
    let place = spot;
    const hosts = [...marked.values()].map((saved) => saved.host);
    while (hosts.includes(place.nextElementSibling)) place = place.nextElementSibling;
    place.after(host);
    marked.set(key, { inputs, host, restore: outline(inputs, text.style.color) });
    // 화면 낭독기는 Shadow DOM 안의 글자를 칸과 연결할 수 없어 이유를 칸에도 지정
    inputs.forEach((input) => {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-description", message);
    });
    return host.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? host.getClientRects().length > 0;
  }

  /** 칸의 테두리를 빨간색으로 표시. 테두리가 없는 칸은 그림자로, 초점이 있는 칸은 초점 테두리로도 표시. 원래 모양으로 되돌리는 함수 반환 */
  function outline(inputs, color) {
    const styles = { "border-color": color, "box-shadow": `0 0 0 1px ${color}`, "outline-color": color };
    const boxes = inputs.filter(({ type }) => type !== "radio" && type !== "checkbox");
    const before = boxes.flatMap(({ style }) =>
      Object.keys(styles).map((name) => [style, name, style.getPropertyValue(name), style.getPropertyPriority(name)]),
    );
    boxes.forEach(({ style }) => Object.entries(styles).forEach(([name, value]) => style.setProperty(name, value, "important")));
    return () => before.forEach(([style, name, value, priority]) => style.setProperty(name, value, priority));
  }

  function unmark(key) {
    const saved = marked.get(key);
    if (!saved) return;
    marked.delete(key);
    saved.host.remove();
    saved.restore();
    saved.inputs.forEach((input) => ["aria-invalid", "aria-description"].forEach((name) => input.removeAttribute(name)));
  }

  /** 칸마다 이유를 표시하고 첫 번째 칸으로 이동. 숨겨진 칸의 이유는 첫 번째 칸 위에 표시 */
  function showReasons(reasons) {
    const hidden = reasons.filter(([field, message]) => !mark(field, message)).map(([{ label }, message]) => `${label}: ${message}`);
    showError(hidden.join("\n"));
    const first = [...marked.values()].find(({ host }) => host.getClientRects().length > 0);
    first?.inputs[0].focus({ preventScroll: true });
    // 칸의 이름과 이유가 함께 보이도록 이동
    first?.inputs[0].scrollIntoView({ block: "center", behavior: "instant" });
    first?.host.scrollIntoView({ block: "nearest", behavior: "instant" });
    if (!first && hidden.length > 0) notice.host.scrollIntoView({ block: "center", behavior: "instant" });
  }

  /** 입력 내용을 지우지 않고 신청 버튼만 잠금 */
  let buttonContent;
  function setSending(value) {
    if (sending === value) return;
    sending = value;
    button.disabled = value;
    const isInput = button.tagName === "INPUT";
    if (value) {
      buttonContent = isInput ? button.value : [...button.childNodes];
      if (isInput) button.value = "신청하는 중";
      else button.replaceChildren("신청하는 중");
      return;
    }
    if (isInput) button.value = buttonContent;
    else button.replaceChildren(...buttonContent);
    applyTexts();
  }

  function submit() {
    if (!settings?.open || sending) return;
    [...marked.keys()].forEach(unmark);
    markConsent("");
    const answers = collect();
    const reasons = settings.fields.map((field) => [field, reasonOf(field, answers[field.key])]).filter(([, message]) => message);
    if (!isChecked("privacy")) markConsent("개인정보 수집 및 이용에 동의해 주세요.");
    showReasons(reasons);
    if (reasons.length > 0) return;
    // 설정에 없는 칸이 HTML의 조건에 맞지 않으면 이유를 표시할 자리가 없어 말풍선 사용
    if (!form.reportValidity()) {
      showError("입력한 내용을 확인해 주세요.");
      return;
    }
    if (!isChecked("privacy")) {
      consent.getElementById("privacy").focus();
      return;
    }
    setSending(true);
    parent.postMessage({ type: "leadmagnet:submit", answers, privacyAgreed: true, marketingAgreed: settings.marketing && isChecked("marketing") }, "*");
  }

  function fail({ message, fieldErrors, resetConsent }) {
    setSending(false);
    if (resetConsent) {
      const privacy = consent.getElementById("privacy");
      privacy.checked = false;
      markConsent(message);
      privacy.focus({ preventScroll: true });
      consent.host.scrollIntoView({ block: "center", behavior: "instant" });
      return;
    }
    const reasons = settings.fields.filter(({ key }) => fieldErrors[key]).map((field) => [field, fieldErrors[field.key]]);
    if (reasons.length > 0) {
      showReasons(reasons);
      return;
    }
    showError(message);
    notice.host.scrollIntoView({ block: "center", behavior: "instant" });
  }

  // 등록한 HTML의 스크립트보다 먼저 받아, 가짜 완료 안내나 다른 전송이 실행되지 않도록 중단.
  // Enter로 신청해도 브라우저가 신청 버튼의 click을 실행
  addEventListener(
    "click",
    (event) => {
      if (!button || !event.composedPath().includes(button)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      submit();
    },
    true,
  );

  // 고치기 시작한 칸의 오류만 제거
  ["input", "change"].forEach((type) =>
    addEventListener(type, ({ target }) => [...marked].filter(([, { inputs }]) => inputs.includes(target)).forEach(([key]) => unmark(key)), true),
  );

  addEventListener("message", (event) => {
    if (event.source !== parent || parent === window) return;
    if (event.data?.type === "leadmagnet:settings") apply(event.data);
    if (event.data?.type === "leadmagnet:failure" && settings) fail(event.data);
  });
})();
