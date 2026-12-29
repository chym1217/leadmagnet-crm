import type { Metadata } from "next";
import { Suspense } from "react";
import { CampaignList } from "@/features/campaigns/list";

export const metadata: Metadata = { title: "캠페인" };

export default function CampaignsPage() {
  return (
    <Suspense>
      <CampaignList />
    </Suspense>
  );
}
