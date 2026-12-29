import type { Metadata } from "next";
import { Suspense } from "react";
import { CampaignStats } from "@/features/stats/campaign-stats";
import { routeId } from "@/lib/route-id";

export const metadata: Metadata = { title: "성과" };

export default async function CampaignStatsPage({ params }: PageProps<"/admin/campaigns/[id]/stats">) {
  const id = routeId((await params).id);
  return (
    <Suspense>
      <CampaignStats id={id} />
    </Suspense>
  );
}
