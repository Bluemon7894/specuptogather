"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { LoginLink, useAuth } from "./auth";

const NAV = [["/jobs", "채용 공고"], ["/profile", "내 스펙"], ["/documents", "내 자소서"]] as const;

export function Header() {
  const path = usePathname();
  const ref = useRef<HTMLElement>(null);
  const { user, loading, logout, error } = useAuth();
  // 소개 화면은 메뉴 뒤까지 하늘이 이어지도록 메뉴 높이만큼 끌어올린다.
  useEffect(() => {
    const watch = new ResizeObserver(() => document.documentElement.style.setProperty("--head", `${ref.current?.offsetHeight ?? 0}px`));
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return (
    <header ref={ref} className="site-header no-print">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 px-5 lg:px-6">
        <Link href="/" className="display py-4 text-xl">스펙업투게더</Link>
        <nav aria-label="주요 메뉴" className="order-last -mx-2 flex w-full sm:order-none sm:mx-0 sm:w-auto">
          {NAV.map(([href, name]) => {
            const on = path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`relative px-2 pb-3 text-[15px] sm:px-3 sm:py-5 ${on ? "font-bold" : "font-medium opacity-80 hover:opacity-100"}`}>
                {name}
                {on && <motion.span layoutId="nav" className="absolute inset-x-2 bottom-1.5 h-[3px] bg-cobalt sm:inset-x-3 sm:bottom-3" transition={{ type: "spring", stiffness: 260, damping: 28 }} />}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto">
          {loading ? null : user ? (
            <button className="min-h-11 px-2 text-sm opacity-80 hover:opacity-100" onClick={logout}>로그아웃</button>
          ) : path !== "/login" && <LoginLink className="btn btn-sm">로그인</LoginLink>}
        </div>
      </div>
      {error && <p role="alert" className="bg-white px-5 py-2 text-center text-sm text-lack">{error}</p>}
    </header>
  );
}
