import type { Metadata } from "next";
import { CampaignFormTab } from "@/features/campaigns/form";
import { routeId } from "@/lib/route-id";

export const metadata: Metadata = { title: "신청 폼" };

export default async function CampaignFormPage({ params }: PageProps<"/admin/campaigns/[id]/form">) {
  return <CampaignFormTab id={routeId((await params).id)} />;
}
