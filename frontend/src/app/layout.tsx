import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "리드마그넷 CRM", template: "%s | 리드마그넷 CRM" },
  robots: { index: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
