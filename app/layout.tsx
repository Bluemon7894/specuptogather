import { PageFlow } from "@/components/page-flow";
import type { Metadata, Viewport } from "next";
import { Archivo, Hahmlet } from "next/font/google";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { AskHost } from "@/components/ask";
import { AuthProvider } from "@/components/auth";
import { Header } from "@/components/header";
import { Smooth } from "@/components/smooth";

const display = Hahmlet({ variable: "--font-hahmlet", preload: false, display: "swap" });
// 영어 낱말에만 쓰는 넓은 산세리프
const latin = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"], display: "swap" });
export const metadata: Metadata = {
  title: { default: "스펙업투게더 | 직업계고 취업 준비", template: "%s | 스펙업투게더" },
  description: "직업계고 학생이 전공에 맞는 공공기관 공고를 찾고, 부족한 조건을 확인하고, 자소서까지 준비하도록 도와드려요.",
};
export const viewport: Viewport = { themeColor: "#f5f6f8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${display.variable} ${latin.variable}`} suppressHydrationWarning>
      <body>
        <Smooth />
        <AuthProvider>
          <Header />
          <PageFlow>{children}</PageFlow>
          <AskHost />
        </AuthProvider>
      </body>
    </html>
  );
}
