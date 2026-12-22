"use client";
import { useSyncExternalStore } from "react";
// 기기의 '동작 줄이기' 설정을 따르되, 사용자가 직접 켜면 그 선택을 기억한다.
const KEY = "specup-motion", QUERY = "(prefers-reduced-motion: reduce)";
const listeners = new Set<() => void>();
export const motionOn = () => {
  try { if (localStorage.getItem(KEY) === "on") return true; } catch {}
  return !matchMedia(QUERY).matches;
};
export function enableMotion() {
  try { localStorage.setItem(KEY, "on"); } catch {}
  listeners.forEach((f) => f());
}
function subscribe(f: () => void) {
  const m = matchMedia(QUERY);
  listeners.add(f); m.addEventListener("change", f);
  return () => { listeners.delete(f); m.removeEventListener("change", f); };
}
export const useMotionOn = () => useSyncExternalStore(subscribe, motionOn, () => true);
