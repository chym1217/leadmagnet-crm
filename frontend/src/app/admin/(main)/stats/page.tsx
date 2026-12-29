import type { Metadata } from "next";
import { Suspense } from "react";
import { StatsOverview } from "@/features/stats/overview";

export const metadata: Metadata = { title: "통계" };

export default function StatsPage() {
  return (
    <Suspense>
      <StatsOverview />
    </Suspense>
  );
}
