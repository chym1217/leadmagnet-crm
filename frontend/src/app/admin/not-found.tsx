import Link from "next/link";
import { NotFoundPage } from "@/components/not-found-page";
import { Button } from "@/components/ui/button";

export default function AdminNotFound() {
  return (
    <NotFoundPage>
      <Button asChild className="mt-6">
        <Link href="/admin/campaigns">캠페인으로 이동</Link>
      </Button>
    </NotFoundPage>
  );
}
