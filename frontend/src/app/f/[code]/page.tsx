import type { Metadata } from "next";
import { PublicForm } from "@/features/public-form/public-form";

export const metadata: Metadata = { title: { absolute: "신청하기" } };

export default async function PublicFormPage({ params }: PageProps<"/f/[code]">) {
  return <PublicForm code={(await params).code} />;
}
