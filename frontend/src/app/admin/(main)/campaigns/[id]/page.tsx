import { redirect } from "next/navigation";
import { routeId } from "@/lib/route-id";

export default async function CampaignPage({ params }: PageProps<"/admin/campaigns/[id]">) {
  redirect(`/admin/campaigns/${routeId((await params).id)}/stats`);
}
