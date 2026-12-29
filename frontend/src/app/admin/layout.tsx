import { QueryProvider } from "@/components/admin/query-provider";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <QueryProvider>{children}</QueryProvider>;
}
