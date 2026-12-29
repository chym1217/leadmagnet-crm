import type { Metadata } from "next";

export const metadata: Metadata = { title: "캠페인" };

export default function CampaignsPage() {
  return (
    <>
      <h1 className="mb-5 text-2xl font-bold tracking-tight">캠페인</h1>
      <p className="rounded-2xl bg-card px-4 py-14 text-center text-muted-foreground">아직 만들고 있는 화면입니다.</p>
    </>
  );
}
