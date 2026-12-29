import { StatusBadge } from "@/components/admin/status-badge";
import type { FormStatus } from "./campaigns";

const STATUS = {
  DRAFT: { tone: "ready", label: "준비 중" },
  OPEN: { tone: "on", label: "공개" },
  CLOSED: { tone: "off", label: "중지" },
} as const;

export function FormBadge({ status }: { status: FormStatus }) {
  return <StatusBadge tone={STATUS[status].tone}>{STATUS[status].label}</StatusBadge>;
}
