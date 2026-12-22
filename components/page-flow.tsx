"use client";
import { ViewTransition } from "react";
import { usePathname } from "next/navigation";

// 주소마다 새 화면으로 취급해, 이전 화면은 보던 자리에서 그대로 걷히고 새 화면은 스스로 떠오른다.
export function PageFlow({ children }: { children: React.ReactNode }) {
  return <ViewTransition key={usePathname()} enter="page-in" exit="page-out" default="none"><main className="relative">{children}</main></ViewTransition>;
}
