import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "페이지를 찾을 수 없습니다" };

/** 다른 화면과 맞지 않는 관리자 주소. 이동 버튼이 있는 관리자용 안내 표시 */
export default function MissingPage() {
  notFound();
}
