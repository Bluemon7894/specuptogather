"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import Lenis from "lenis";
import { useMotionOn } from "@/lib/motion-pref";

let now: Lenis | null = null;
// 정한 자리까지 천천히 출발해 천천히 멈춘다. 움직임을 껐으면 바로 옮긴다.
export function glide(y: number, done: () => void = () => {}) {
  if (!now) { window.scrollTo(0, y); return done(); }
  now.scrollTo(y, { duration: 2.4, easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), onComplete: done });
}
// 모든 화면이 같은 관성으로 스크롤된다.
export function Smooth() {
  const on = useMotionOn(), path = usePathname(), lenis = useRef<Lenis | null>(null);
  useEffect(() => {
    document.documentElement.dataset.motion = on ? "on" : "off";
    if (!on) return;
    const l = (lenis.current = new Lenis({ autoRaf: true, lerp: 0.1, anchors: true, allowNestedScroll: true }));
    now = l;
    return () => { l.destroy(); lenis.current = null; if (now === l) now = null; };
  }, [on]);
  useEffect(() => { lenis.current?.stop(); lenis.current?.start(); }, [path]);
  return null;
}
