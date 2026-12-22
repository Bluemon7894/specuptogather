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
  description: "공공기관 채용 공고를 전공에 맞게 찾고, 내 스펙과 비교해 자소서 초안까지 준비하세요.",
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
