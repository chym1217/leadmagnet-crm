import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TemplateDetail } from "@/features/templates/detail";

export const metadata: Metadata = { title: "HTML 템플릿" };

export default async function TemplatePage({ params }: PageProps<"/admin/templates/[id]">) {
  const { id } = await params;
  if (!/^[1-9]\d{0,14}$/.test(id)) notFound();
  return <TemplateDetail id={Number(id)} />;
}
