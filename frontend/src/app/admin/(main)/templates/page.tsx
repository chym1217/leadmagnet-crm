import type { Metadata } from "next";

export const metadata: Metadata = { title: "HTML 템플릿" };

export default function TemplatesPage() {
  return (
    <>
      <h1 className="mb-7 text-3xl font-bold tracking-tight">HTML 템플릿</h1>
      <p className="rounded-2xl bg-card px-4 py-19 text-center text-muted-foreground">아직 만들고 있는 화면입니다.</p>
    </>
  );
}
