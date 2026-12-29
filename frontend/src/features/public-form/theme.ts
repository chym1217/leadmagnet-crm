type Rgb = [number, number, number];
/** 신청 폼에서 읽은 색. form-runtime.js가 보냄 */
export type FormTheme = { page: Rgb; card: Rgb; button: Rgb; buttonText: Rgb };

const DARK: Rgb = [23, 25, 29];
const WHITE: Rgb = [255, 255, 255];

const isRgb = (value: unknown): value is Rgb =>
  Array.isArray(value) && value.length === 3 && value.every((n) => Number.isInteger(n) && n >= 0 && n <= 255);

/** 등록한 HTML도 같은 메시지를 보낼 수 있으므로 색 숫자만 받고, 나머지는 무시 */
export function readTheme(data: unknown): FormTheme | null {
  if (typeof data !== "object" || data === null) return null;
  const { type, page, card, button, buttonText } = data as Record<string, unknown>;
  if (type !== "leadmagnet:theme" || !isRgb(page) || !isRgb(card) || !isRgb(button) || !isRgb(buttonText)) return null;
  return { page, card, button, buttonText };
}

function luminance(color: Rgb) {
  const [r, g, b] = color.map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 명암비. 1은 같은 색, 21은 검정과 흰색 */
function contrast(a: Rgb, b: Rgb) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const readableOn = (background: Rgb) => (contrast(DARK, background) >= contrast(WHITE, background) ? DARK : WHITE);
const css = (color: Rgb) => `rgb(${color.join(", ")})`;

/** 완료 화면의 색. 폼의 색이 어떻든 글자와 버튼이 보이도록 조정 */
export function completionColors({ page, card, button, buttonText }: FormTheme) {
  const text = readableOn(card);
  const visible = contrast(button, card) >= 1.5;
  const buttonColor = visible ? button : text;
  const label = visible && contrast(buttonText, button) >= 3 ? buttonText : readableOn(buttonColor);
  return {
    page: { backgroundColor: css(page) },
    card: { backgroundColor: css(card), color: css(text) },
    button: { backgroundColor: css(buttonColor), color: css(label) },
  };
}
