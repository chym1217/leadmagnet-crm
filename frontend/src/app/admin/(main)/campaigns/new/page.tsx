import type { Metadata } from "next";
import { CampaignCreate } from "@/features/campaigns/create";

export const metadata: Metadata = { title: "캠페인 만들기" };

export default async function NewCampaignPage({ searchParams }: PageProps<"/admin/campaigns/new">) {
  const template = Number((await searchParams).template);
  return <CampaignCreate initialTemplateId={Number.isSafeInteger(template) && template > 0 ? template : null} />;
}
