import type { Metadata } from "next";
import { Suspense } from "react";
import { CampaignLeads } from "@/features/campaigns/leads";
import { routeId } from "@/lib/route-id";

export const metadata: Metadata = { title: "신청자" };

export default async function CampaignLeadsPage({ params }: PageProps<"/admin/campaigns/[id]/leads">) {
  const id = routeId((await params).id);
  return (
    <Suspense>
      <CampaignLeads id={id} />
    </Suspense>
  );
}
