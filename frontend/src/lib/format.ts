const dateTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** 2026.12.29 18:05 */
export function formatDateTime(iso: string) {
  const part = Object.fromEntries(dateTime.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]));
  return `${part.year}.${part.month}.${part.day} ${part.hour}:${part.minute}`;
}

/** 010-1234-5678. 휴대폰이나 지역 번호가 아니면 숫자 그대로 표시 */
export function formatPhone(digits: string | null) {
  if (!digits) return "";
  const match = /^(02|0\d{2})(\d{3,4})(\d{4})$/.exec(digits);
  return match ? match.slice(1).join("-") : digits;
}
