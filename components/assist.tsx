"use client";
import { useState } from "react";
import { postAI } from "@/lib/client";
import type { Assist, Profile } from "@/lib/types";
import { Reading } from "./reading";

const ACTIONS = [["ideas", "무엇을 쓸지 질문받기"], ["write", "이 항목 써 주기"], ["polish", "다듬기"], ["check", "점검하기"]] as const;

/* 자소서 한 항목 옆에서 돕는다. 제안은 누르기 전까지 글에 들어가지 않고, 넣은 뒤에도 되돌릴 수 있다. */
export function AssistBar({ jobId, profile, section, text, onApply }: { jobId: string; profile: Profile; section: string; text: string; onApply: (t: string) => void }) {
  const [busy, setBusy] = useState(false), [res, setRes] = useState<Assist | null>(null), [error, setError] = useState(""), [note, setNote] = useState(""), [before, setBefore] = useState<string | null>(null), [more, setMore] = useState(false);
  async function run(action: string) {
    setBusy(true); setError(""); setRes(null); setMore(action === "write" && !!text.trim());
    try { setRes(await (await postAI("assist", { jobId, profile, help: { action, section, text: text.slice(0, 3000), note: note.trim().slice(0, 300) } })).json()); if (action === "ask") setNote(""); }
    catch (e) { setError(e instanceof Error ? e.message : "다시 시도해 주세요."); } finally { setBusy(false); }
  }
  const apply = (t: string) => { setBefore(text); onApply(t.replace(/^#+ /gm, "")); setRes(null); }; // "## "는 항목을 나누는 표시라 글에 넣지 않는다
  const written = !!text.trim();
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`${section} AI 도움`}>
        {ACTIONS.filter(([a]) => written || a === "ideas" || a === "write").map(([a, name]) => <button key={a} type="button" className="chip" disabled={busy} onClick={() => run(a)}>{a === "write" && written ? "이어서 써 주기" : name}</button>)}
        {before !== null && !busy && <button type="button" className="min-h-11 px-2 text-[15px] font-semibold underline underline-offset-4" onClick={() => { onApply(before); setBefore(null); }}>되돌리기</button>}
      </div>
      <form className="mt-3 flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (note.trim() && !busy) run("ask"); }}>
        <input className="field !text-[17px]" aria-label={`${section}에 대해 AI에게 부탁하기`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: 점검표 이야기를 앞으로 옮겨 줘" />
        <button className="btn btn-sm shrink-0" disabled={busy || !note.trim()}>부탁하기</button>
      </form>
      {busy && <div className="mt-6"><Reading>{`${section}, 같이 보고 있어요.`}</Reading></div>}
      {error && <p className="mt-4 text-lack" role="alert">{error}</p>}
      {res && !busy && (
        <div className="unfold mt-6 bg-[#dfe8ff] p-6 lg:p-8" aria-live="polite">
          <p className="serif text-xl leading-snug lg:text-2xl">{res.message}</p>
          {res.points.length > 0 && <ol className="mt-4 space-y-2 text-[17px]">{res.points.map((x, i) => <li key={i} className="flex gap-3"><b className="latin mt-1.5 w-6 shrink-0 text-lamp">{i + 1}</b><span>{x}</span></li>)}</ol>}
          {res.suggestion.trim() && <>
            <p className="mt-6 whitespace-pre-line border-t border-ink/30 pt-5 text-[17px] leading-[1.95]">{res.suggestion}</p>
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
