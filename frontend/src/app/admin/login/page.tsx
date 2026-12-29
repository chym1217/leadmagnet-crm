import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { LoginForm } from "@/features/auth/login-form";
import { MagnetScene } from "@/features/auth/magnet-scene";

export const metadata: Metadata = { title: "로그인" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] bg-card lg:h-dvh lg:min-h-160 lg:grid-cols-[2fr_3fr] lg:grid-rows-1">
      <div className="flex flex-col items-center bg-primary px-6 py-6 text-primary-foreground lg:min-h-0 lg:px-13 lg:py-11">
        <p className="flex items-center gap-3 text-2xl font-bold tracking-tight lg:flex-col lg:gap-4 lg:pt-[3vh] lg:text-[clamp(26px,2vw,38px)]">
          <Logo inverted className="size-9 lg:size-[clamp(46px,3.1vw,60px)]" />
          리드마그넷 CRM
        </p>
        <MagnetScene className="mt-4 h-52 w-full lg:mt-7 lg:h-0 lg:min-h-0 lg:flex-1" />
      </div>
      <div className="flex items-start justify-center lg:items-center lg:justify-start lg:pl-[8vw]">
        <LoginForm />
      </div>
    </main>
  );
}
