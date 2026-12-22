"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./auth";

const NAV = [["/jobs", "채용 공고"], ["/profile", "내 스펙"], ["/documents", "내 자소서"]] as const;

export function Header() {
  const path = usePathname();
  const { user, loading, login, logout, error } = useAuth();
  return (
    <header className="no-print sticky top-0 z-50 border-b border-line bg-mist/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-5">
        <Link href="/" className="py-4 text-lg font-extrabold tracking-tight">스펙업투게더</Link>
        <nav aria-label="주요 메뉴" className="order-last -mx-2 flex w-full sm:order-none sm:mx-0 sm:w-auto">
          {NAV.map(([href, name]) => {
            const on = path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`px-2 pb-3 text-[15px] sm:px-3 sm:py-4 ${on ? "font-bold text-cobalt" : "text-soft hover:text-ink"}`}>
                {name}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto">
          {loading ? null : user ? (
            <button className="min-h-11 px-2 text-sm text-soft hover:text-ink" onClick={logout}>로그아웃</button>
          ) : (
            <button className="btn btn-sm" onClick={login}>로그인</button>
          )}
        </div>
      </div>
      {error && <p role="alert" className="bg-lack/10 px-5 py-2 text-center text-sm text-lack">{error}</p>}
    </header>
  );
}
