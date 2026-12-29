import type { Metadata } from "next";
import { CampaignLinks } from "@/features/campaigns/links";
import { routeId } from "@/lib/route-id";

export const metadata: Metadata = { title: "배포 링크" };

export default async function CampaignLinksPage({ params }: PageProps<"/admin/campaigns/[id]/links">) {
  return <CampaignLinks id={routeId((await params).id)} />;
}
