import type { Metadata, Viewport } from "next";
import { Hahmlet } from "next/font/google";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { AuthProvider } from "@/components/auth";
import { Header } from "@/components/header";
import { WorldCanvas } from "@/components/world";

const display = Hahmlet({ weight: ["400", "600"], variable: "--font-hahmlet", preload: false, display: "swap" });
export const metadata: Metadata = {
  title: { default: "스펙업투게더 | 직업계고 취업 준비", template: "%s | 스펙업투게더" },
  description: "공공기관 채용 공고를 전공에 맞게 찾고, 내 스펙과 비교해 자소서 초안까지 준비하세요.",
};
export const viewport: Viewport = { themeColor: "#edf1f6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={display.variable} suppressHydrationWarning>
      <body>
        <WorldCanvas />
        <AuthProvider>
          <Header />
          <main>{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
