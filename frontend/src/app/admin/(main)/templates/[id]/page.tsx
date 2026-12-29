import type { Metadata } from "next";
import { TemplateDetail } from "@/features/templates/detail";
import { routeId } from "@/lib/route-id";

export const metadata: Metadata = { title: "HTML 템플릿" };

export default async function TemplatePage({ params }: PageProps<"/admin/templates/[id]">) {
  return <TemplateDetail id={routeId((await params).id)} />;
}
