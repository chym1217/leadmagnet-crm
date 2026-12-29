import { StatusBadge } from "@/components/admin/status-badge";

export function ActiveBadge({ active }: { active: boolean }) {
  return <StatusBadge tone={active ? "on" : "off"}>{active ? "사용" : "사용 안 함"}</StatusBadge>;
}
