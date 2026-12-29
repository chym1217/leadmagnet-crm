import { notFound } from "next/navigation";

/** 주소의 번호. 숫자가 아니면 없는 화면으로 처리 */
export function routeId(id: string) {
  if (!/^[1-9]\d{0,14}$/.test(id)) notFound();
  return Number(id);
}
