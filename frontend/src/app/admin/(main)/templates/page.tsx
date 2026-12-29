import type { Metadata } from "next";
import { Suspense } from "react";
import { TemplateList } from "@/features/templates/list";

export const metadata: Metadata = { title: "HTML 템플릿" };

export default function TemplatesPage() {
  return (
    <Suspense>
      <TemplateList />
    </Suspense>
  );
}
