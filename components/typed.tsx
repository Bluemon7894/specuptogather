"use client";
import { useEffect, useRef, useState } from "react";

export const still = () => document.documentElement.dataset.motion === "off" || document.hidden;

/* 도우미가 펜으로 써 내려가듯 글자가 차례로 나타난다. 자리는 처음부터 잡아 두어 아래 내용이 밀리지 않는다.
   누르면 끝까지 바로 보이고, 화면 읽기 프로그램에는 완성된 글을 한 번만 읽어 준다. */
export function Typed({ text, wait = 0, className = "" }: { text: string; wait?: number; className?: string }) {
  const [at, setAt] = useState(0), end = useRef(false), done = at >= text.length;
  useEffect(() => {
    end.current = false;
    if (still()) return setAt(text.length);
    setAt(0);
    const from = performance.now() + wait, pace = typing(text);
    const id = setInterval(() => {
      const n = end.current || document.hidden ? text.length : Math.max(0, Math.floor((performance.now() - from) / pace));
      setAt(Math.min(n, text.length));
      if (n >= text.length) clearInterval(id);
    }, 30);
    return () => clearInterval(id);
  }, [text, wait]);
  return (
    <span className={`${className} ${done ? "" : "cursor-pointer"}`} onClick={() => { end.current = true; setAt(text.length); }}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{text.slice(0, at)}{!done && at > 0 && <i className="pen" />}<span className="opacity-0">{text.slice(at)}</span></span>
    </span>
  );
}
// 짧은 글은 또박또박, 긴 글은 5초 안에 끝나게 쓴다.
const typing = (text: string) => Math.min(34, 5000 / Math.max(1, text.length));
export const typingTime = (text: string) => text.length * typing(text);
