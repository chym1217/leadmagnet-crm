export type Submission = { answers: Record<string, string[]>; privacyAgreed: boolean; marketingAgreed: boolean };

const MAX_FIELDS = 100;
const MAX_VALUES = 200;
const MAX_LENGTH = 5000;

const isValues = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= MAX_VALUES && value.every((item) => typeof item === "string" && item.length <= MAX_LENGTH);

/** 폼에서 보낸 신청 값. 등록한 HTML도 같은 메시지를 보낼 수 있어 모양과 길이를 확인. 내용은 서버가 검사 */
export function readSubmission(data: unknown): Submission | null {
  if (typeof data !== "object" || data === null) return null;
  const { type, answers, privacyAgreed, marketingAgreed } = data as Record<string, unknown>;
  if (type !== "leadmagnet:submit" || typeof answers !== "object" || answers === null) return null;
  const entries = Object.entries(answers);
  if (entries.length > MAX_FIELDS || !entries.every(([, values]) => isValues(values))) return null;
  return { answers: Object.fromEntries(entries), privacyAgreed: privacyAgreed === true, marketingAgreed: marketingAgreed === true };
}
