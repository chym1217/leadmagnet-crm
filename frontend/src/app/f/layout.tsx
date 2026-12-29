import { QueryProvider } from "@/components/admin/query-provider";

export default function PublicFormLayout({ children }: { children: React.ReactNode }) {
  return <QueryProvider>{children}</QueryProvider>;
}
