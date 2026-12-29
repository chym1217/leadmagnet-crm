import type { Metadata } from "next";
import { TemplateRegister } from "@/features/templates/register";

export const metadata: Metadata = { title: "HTML 등록" };

export default function NewTemplatePage() {
  return <TemplateRegister />;
}
