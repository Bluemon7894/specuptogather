"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import Lenis from "lenis";
import { useMotionOn } from "@/lib/motion-pref";

// 모든 화면이 같은 관성으로 스크롤된다.
export function Smooth() {
  const on = useMotionOn(), path = usePathname(), lenis = useRef<Lenis | null>(null);
  useEffect(() => {
    document.documentElement.dataset.motion = on ? "on" : "off";
    if (!on) return;
    const l = (lenis.current = new Lenis({ autoRaf: true, lerp: 0.1, anchors: true, allowNestedScroll: true }));
    return () => { l.destroy(); lenis.current = null; };
  }, [on]);
  useEffect(() => { lenis.current?.stop(); lenis.current?.start(); }, [path]);
  return null;
}
