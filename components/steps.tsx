"use client";
import { useEffect } from "react";
import { glide } from "./smooth";

/* 홈에서 스페이스를 누를 때마다 다음 장면으로 간다. Shift와 함께 누르면 앞 장면으로 돌아간다.
   발표용 리모컨이 보내는 Page Down, Page Up도 똑같이 움직인다. */
function stops() {
  const y = (el: Element) => el.getBoundingClientRect().top + scrollY, max = document.documentElement.scrollHeight - innerHeight;
  const all = [0];
  document.querySelectorAll<HTMLElement>("[data-stop]").forEach((el) => {
    // 멈춰 있는 소개 장면은 저마다 움직임이 끝난 지점에 선다.
    const at = el.dataset.stop ? el.dataset.stop.split(" ").map(Number) : null;
    if (at) all.push(...at.map((v) => y(el) + v * (el.offsetHeight - innerHeight)));
    else all.push(y(el));
  });
  return all.map((v) => Math.round(Math.min(max, v)));
}

export function Steps() {
  useEffect(() => {
    let goal: number | null = null;
    const free = () => { goal = null; };
    function key(e: KeyboardEvent) {
      const back = e.key === "PageUp" || (e.key === " " && e.shiftKey);
      if (!back && e.key !== " " && e.key !== "PageDown") return;
      if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
      // 입력칸과 버튼에서는 스페이스가 원래 하던 일을 한다.
      if ((e.target as HTMLElement).closest?.("input, textarea, select, button, summary, dialog, [contenteditable], [role='listbox']")) return;
      e.preventDefault();
      if (e.repeat) return;
      const from = goal ?? scrollY, all = stops();
      const next = back ? all.findLast((v) => v < from - 8) : all.find((v) => v > from + 8);
      if (next === undefined) return;
      goal = next;
      glide(next, () => { if (goal === next) goal = null; });
    }
    addEventListener("keydown", key); addEventListener("wheel", free, { passive: true }); addEventListener("touchstart", free, { passive: true }); addEventListener("pointerdown", free);
    return () => { removeEventListener("keydown", key); removeEventListener("wheel", free); removeEventListener("touchstart", free); removeEventListener("pointerdown", free); };
  }, []);
  return null;
}
