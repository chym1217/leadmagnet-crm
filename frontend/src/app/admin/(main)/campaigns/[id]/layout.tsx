import { CampaignLayout } from "@/features/campaigns/header";
import { routeId } from "@/lib/route-id";

export default async function Layout({ params, children }: LayoutProps<"/admin/campaigns/[id]">) {
  return <CampaignLayout id={routeId((await params).id)}>{children}</CampaignLayout>;
}
