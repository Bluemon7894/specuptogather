"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { LoginLink, useAuth } from "./auth";
import { slide } from "./page-flow";

const NAV = [["/jobs", "공고"], ["/profile", "내 스펙"], ["/pick", "추천"], ["/documents", "자소서"]] as const;

export function Header() {
  const path = usePathname();
  const { user, loading, logout, error } = useAuth();
  const [leaving, setLeaving] = useState(false);
  // 단색으로 꽉 찬 장면 위에서는 메뉴를 그 장면에 맞춘다. 장면이 밀려 올라가는 동안에는 글자가 겹치지 않게 바탕을 채운다.
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    const match = () => {
      const under = [...document.querySelectorAll<HTMLElement>("[data-ink]")].filter((el) => { const b = el.getBoundingClientRect(); return b.top <= 36 && b.bottom > 36; }).at(-1);
      root.setProperty("--bar", under ? under.dataset.bar ?? (under.getBoundingClientRect().top < -1 ? getComputedStyle(under).backgroundColor : "transparent") : ""); root.setProperty("--bar-ink", under?.dataset.ink ?? "");
    };
    match(); window.addEventListener("scroll", match, { passive: true }); window.addEventListener("resize", match);
    return () => { window.removeEventListener("scroll", match); window.removeEventListener("resize", match); };
  }, [path]);
  const item = (on: boolean) => `nav flex min-h-11 items-center whitespace-nowrap ${on ? "is-on" : ""}`;
  return (
    <header className="site-header no-print fixed inset-x-0 top-0 z-50">
      <div className="wrap flex h-16 items-center justify-between max-[380px]:px-3 lg:h-20">
        <Link href="/" className="logo flex min-h-11 items-center whitespace-nowrap font-letter text-[15px] font-bold min-[360px]:text-[17px] min-[400px]:text-lg tracking-[-0.06em] lg:text-2xl">스펙업투게더</Link>
        <nav aria-label="주요 메뉴" className="flex gap-1.5 text-[13px] min-[360px]:gap-2.5 min-[360px]:text-[14px] min-[400px]:gap-3.5 min-[400px]:text-[15px] sm:gap-8 lg:text-[17px]">
          {NAV.map(([href, name]) => <Link key={href} href={href} transitionTypes={slide(path, href)} aria-current={path.startsWith(href) ? "page" : undefined} className={item(path.startsWith(href))}>{name}</Link>)}
          {loading ? <span className={`${item(false)} opacity-0`} aria-hidden>로그인</span> : user
            ? <button className={item(false)} disabled={leaving} onClick={async () => {
              setLeaving(true);
              try { await logout(); } finally { setLeaving(false); }
            }}>{leaving ? "처리 중" : "로그아웃"}</button>
            : <LoginLink className={item(path === "/login")}>로그인</LoginLink>}
        </nav>
      </div>
      {error && <p role="alert" className="wrap bg-(--page) pb-3 text-sm text-lack">{error}</p>}
    </header>
  );
}
