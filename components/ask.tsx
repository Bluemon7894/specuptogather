"use client";
import { useEffect, useRef, useState } from "react";

type Question = { title: string; body?: string; yes: string; answer: (ok: boolean) => void };
let show: ((q: Question) => void) | null = null;
// 브라우저 기본 확인 창 대신 쓴다. 확인을 누르면 true.
export const ask = (title: string, yes: string, body?: string) => new Promise<boolean>((answer) => (show ? show({ title, yes, body, answer }) : answer(false)));

export function AskHost() {
  const [q, setQ] = useState<Question | null>(null), box = useRef<HTMLDialogElement>(null);
  useEffect(() => { show = setQ; return () => { show = null; }; }, []);
  useEffect(() => { if (q) box.current?.showModal(); }, [q]);
  const done = (ok: boolean) => { q?.answer(ok); setQ(null); };
  if (!q) return null;
  return (
    <dialog ref={box} className="ask-box" aria-labelledby="ask-title" onCancel={(e) => { e.preventDefault(); done(false); }} onClick={(e) => { if (e.target === box.current) done(false); }}>
      <div className="p-7 lg:p-10">
        <h2 id="ask-title" className="display text-[1.7rem] !leading-snug lg:text-[2.2rem]">{q.title}</h2>
        {q.body && <p className="mt-3 text-[17px] text-soft">{q.body}</p>}
        <div className="mt-8 flex flex-wrap justify-end gap-3"><button className="btn btn-line" autoFocus onClick={() => done(false)}>그대로 두기</button><button className="btn" onClick={() => done(true)}>{q.yes}</button></div>
      </div>
    </dialog>
  );
}
