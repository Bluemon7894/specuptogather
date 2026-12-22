"use client";
import { ViewTransition } from "react";
import { usePathname } from "next/navigation";

/* 메뉴를 오갈 때 화면이 옆으로 이동한다. 움직임은 가는 곳마다 다르다.
   공고: 나란히 밀림 / 내 스펙: 비스듬한 면이 덮음 / 추천: 물러났다가 다가옴 / 자소서: 책장이 넘어감 / 로그인: 살짝 겹쳐 들어옴
   메뉴 순서대로 앞으로 가면 오른쪽에서, 뒤로 가면 왼쪽에서 들어온다. */
const MENU = ["/jobs", "/profile", "/pick", "/documents", "/login"];
const order = (path: string) => MENU.findIndex((m) => path.startsWith(m));
export function slide(from: string, to: string) {
  const a = order(from), b = order(to);
  return b < 0 || a === b ? [] : [`${MENU[b].slice(1)}-${b > a ? "next" : "prev"}`];
}
const classes = (part: "in" | "out") => ({
  ...Object.fromEntries(MENU.flatMap((m) => [[`${m.slice(1)}-next`, `${m.slice(1)}-${part}`], [`${m.slice(1)}-prev`, `${m.slice(1)}-${part} prev`]])),
  default: part === "in" ? "page-in" : "page-out",
});
const ENTER = classes("in"), EXIT = classes("out");

export function PageFlow({ children }: { children: React.ReactNode }) {
  return <ViewTransition key={usePathname()} enter={ENTER} exit={EXIT} default="none"><main className="relative min-h-svh bg-(--page)">{children}</main></ViewTransition>;
}
