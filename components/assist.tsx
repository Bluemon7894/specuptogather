"use client";
import { useEffect, useRef, useState } from "react";
import { postAI } from "@/lib/client";
import type { Assist, Profile } from "@/lib/types";
import { Reading } from "./reading";
import { glide } from "./smooth";
import { Typed, typingTime } from "./typed";

const ACTIONS = [["ideas", "무엇을 쓸지 조언받기"], ["write", "이 항목 써 주기"], ["polish", "다듬기"], ["check", "냉정하게 점검받기"]] as const;

// 도우미가 지금 무엇을 하고 있는지 말해 준다.
const DOING: Record<string, string> = {
  ideas: "당신의 경험에서 쓸 만한 이야기를 찾고 있어요.",
  write: "당신의 경험을 문장으로 옮기고 있어요.",
  polish: "당신의 문장을 한 줄씩 다듬고 있어요.",
  check: "채용 담당자의 눈으로 읽고 있어요.",
  ask: "부탁한 내용을 읽고 있어요.",
};

/* 자소서 한 항목 옆에서 돕는다. 제안은 누르기 전까지 글에 들어가지 않고, 넣은 뒤에도 되돌릴 수 있다. */
export function AssistBar({ jobId, profile, section, text, onApply }: { jobId: string; profile: Profile; section: string; text: string; onApply: (t: string) => void }) {
  const [busy, setBusy] = useState(false), [res, setRes] = useState<Assist | null>(null), [error, setError] = useState(""), [note, setNote] = useState(""), [before, setBefore] = useState<string | null>(null), [more, setMore] = useState(false), [doing, setDoing] = useState("ask"), panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const top = panel.current?.getBoundingClientRect().top;
    if (res && top !== undefined && top > innerHeight * 0.6) glide(scrollY + top - innerHeight * 0.35);
  }, [res]);
  async function run(action: string) {
    setBusy(true); setDoing(action); setError(""); setRes(null); setMore(action === "write" && !!text.trim());
    try { setRes(await (await postAI("assist", { jobId, profile, help: { action, section, text: text.slice(0, 3000), note: note.trim().slice(0, 300) } })).json()); if (action === "ask") setNote(""); }
    catch (e) { setError(e instanceof Error ? e.message : "다시 시도해 주세요."); } finally { setBusy(false); }
  }
  const apply = (t: string) => { setBefore(text); onApply(t.replace(/^#+ /gm, "")); setRes(null); }; // "## "는 항목을 나누는 표시라 글에 넣지 않는다
  const written = !!text.trim(), spoken = [res?.message ?? "", ...(res?.points ?? [])].map(typingTime); // 펜은 하나라 앞 글을 다 쓴 뒤 다음 글로 넘어간다
  const after = (n: number) => spoken.slice(0, n).reduce((a, b) => a + b, 0);
  return (
    <div className="mt-6">
      <p className="mb-1 text-[15px] font-semibold">AI에게 물어보거나 부탁하기</p>
      <form className="flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (note.trim() && !busy) run("ask"); }}>
        <input className="field !text-[17px]" aria-label={`${section}에 대해 AI에게 물어보거나 부탁하기`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={written ? "예: 두 번째 문장을 더 짧게 고쳐 줘" : "예: 현장실습 이야기로 시작해도 될까?"} />
        <button className="btn btn-sm shrink-0" disabled={busy || !note.trim()}>물어보기</button>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={`${section} AI 도움`}>
        {ACTIONS.filter(([a]) => written || a === "ideas" || a === "write").map(([a, name]) => <button key={a} type="button" className="chip" disabled={busy} onClick={() => run(a)}>{a === "write" && written ? "이어서 써 주기" : name}</button>)}
        {before !== null && !busy && <button type="button" className="min-h-11 px-2 text-[15px] font-semibold underline underline-offset-4" onClick={() => { onApply(before); setBefore(null); }}>되돌리기</button>}
      </div>
      {busy && <div className="mt-6"><Reading>{DOING[doing]}</Reading></div>}
      {error && <p className="mt-4 text-lack" role="alert">{error}</p>}
      {res && !busy && (
        <div ref={panel} className="unfold mt-6 bg-[#dfe8ff] p-6 lg:p-8" aria-live="polite">
          <p className="serif text-xl leading-snug lg:text-2xl"><Typed text={res.message} /></p>
          {res.points.length > 0 && <ol className="mt-4 space-y-2 text-[17px]">{res.points.map((x, i) => <li key={i} className="flex gap-3"><b className="latin mt-1.5 w-6 shrink-0 text-lamp">{i + 1}</b><Typed text={x} wait={after(i + 1)} /></li>)}</ol>}
          {res.suggestion.trim() && <>
            <p className="mt-6 whitespace-pre-line border-t border-ink/30 pt-5 text-[17px] leading-[1.95]"><Typed text={res.suggestion} wait={after(spoken.length)} /></p>
            <p className="mt-2 text-sm text-soft">공백 포함 {res.suggestion.length}자</p>
          </>}
          <div className="mt-5 flex flex-wrap gap-2">
            {res.suggestion.trim() && (more && written
              ? <button type="button" className="btn btn-sm" onClick={() => apply(`${text.trimEnd()}\n${res.suggestion}`)}>뒤에 이어 붙이기</button>
              : <button type="button" className="btn btn-sm" onClick={() => apply(res.suggestion)}>{written ? "이 글로 바꾸기" : "이 글 넣기"}</button>)}
            <button type="button" className="min-h-11 pr-3 text-[15px] underline underline-offset-4" onClick={() => setRes(null)}>닫기</button>
          </div>
        </div>
      )}
    </div>
  );
}
