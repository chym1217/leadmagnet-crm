import { QueryProvider } from "@/components/admin/query-provider";
import { ToastProvider } from "@/components/admin/toast";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <ToastProvider>{children}</ToastProvider>
    </QueryProvider>
  );
}
