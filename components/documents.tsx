"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { postAI, saveDocument } from "@/lib/client";
import { InterviewSchema, type Interview, type Profile, type SavedDoc } from "@/lib/types";
import { ask } from "./ask";
import { useAuth } from "./auth";
import { Reading } from "./reading";
import { PageHead, Type } from "./type";

const LOAD_ERROR = "저장된 내용을 불러오지 못했어요. 새로고침해 주세요.";

export function LetterEditor({ jobId }: { jobId: string }) {
  const { user, profile } = useAuth();
  const [saved, setSaved] = useState<SavedDoc | null | undefined>();
  const [letter, setLetter] = useState("");
  const [tab, setTab] = useState<"letter" | "resume" | "interview">("letter");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, "users", user.uid, "documents", jobId)).then((s) => {
      const d = (s.data() as SavedDoc | undefined) ?? null;
      setSaved(d); setLetter(d?.letter ?? "");
    }).catch(() => { setSaved(null); setError(LOAD_ERROR); });
  }, [user, jobId]);

  if (saved === undefined) return <p className="text-soft" role="status">불러오는 중이에요…</p>;
  if (!saved || !profile) return <div><p className="text-2xl">{error || "먼저 공고에서 내 스펙과 비교해 주세요."}</p><Link href={`/jobs/${jobId}`} className="btn mt-5">공고로 가기</Link></div>;

  async function generate() {
    if (!saved || (letter && !(await ask("지금 자소서를 새 초안으로 바꿀까요?", "새로 쓰기", "직접 고친 내용은 사라져요.")))) return;
    const before = letter;
    setBusy(true); setError(""); setStatus("");
    try {
      const gaps = saved.analysis?.requirements.filter((r) => r.status !== "충족").map((r) => `${r.name}: ${r.reason}`.slice(0, 300)) ?? [];
      const res = await postAI("letter", { jobId, profile, gaps });
      setLetter("");
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += value;
        setLetter(text);
      }
      await save(text);
    } catch (e) {
      setLetter(before);
      setError(e instanceof Error && !/network|fetch|stream/i.test(e.message) ? e.message : "자소서를 끝까지 쓰지 못했어요. 다시 시도해 주세요.");
    } finally { setBusy(false); }
  }
  async function save(text: string) {
    try {
      await saveDocument({ jobId, jobTitle: saved!.jobTitle, org: saved!.org, letter: text });
      setStatus("저장했어요."); setError("");
    } catch { setError("계정에 저장하지 못했어요. 내용을 복사해 둔 뒤 다시 저장해 주세요."); }
  }
  const blanks = letter.match(/\[[^\]]+\]/g)?.length ?? 0;
  const plain = letter.replace(/^## /gm, "");

  return (
    <>
      <div className="no-print">
        <Link href={`/jobs/${jobId}`} className="link">공고로 돌아가기</Link>
        <p aria-hidden lang="en" className="latin mt-4 whitespace-nowrap text-[12vw] lg:text-[8.4vw]">PORTFOLIO</p>
        <p className="mt-7 text-soft lg:mt-10">{saved.org}</p>
        <Type lines={[saved.jobTitle]} className="mt-1 text-[clamp(2rem,4.4vw,3.8rem)]" />
        <div className="rise mt-9 flex gap-2" role="group" aria-label="문서 종류">
          {([["letter", "자소서"], ["interview", "면접 질문"], ["resume", "이력서"]] as const).map(([k, name]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} className={`btn btn-sm ${tab === k ? "" : "btn-line"}`}>{name}</button>)}
        </div>
      </div>
      {tab === "interview" ? <InterviewTab saved={saved} profile={profile} letter={letter} onSaved={(interview) => setSaved({ ...saved, interview })} /> : tab === "resume" ? (
        <>
          <article className="paper print-area mt-8 p-8 lg:p-14">
            <h2 className="display text-4xl">이력서</h2>
            <p className="mt-1 text-soft">지원 공고: {saved.org}, {saved.jobTitle}</p>
            <Row name="전공">{profile.major} 계열</Row>
            <Row name="자격증">{profile.certificates.join(", ") || "없음"}</Row>
            <Row name="보유 기술">{profile.skills.join(", ") || "없음"}</Row>
            <Row name="경험">{profile.experiences.length ? profile.experiences.map((x, i) => <div key={i} className="mb-4"><b>{x.title}</b> <span className="text-soft">{x.period}</span><p className="whitespace-pre-line">{x.description}</p></div>) : "없음"}</Row>
          </article>
          <button className="btn no-print mt-5" onClick={() => window.print()}>인쇄하거나 PDF로 저장</button>
        </>
      ) : (
        <>
          {busy && !letter ? (
            <div className="mt-12"><Reading>경험을 읽고 첫 문장을 고르고 있어요.</Reading></div>
          ) : !letter ? (
            <div className="rise mt-12"><p className="text-xl">저장된 스펙과 분석 결과로 초안을 써 드려요.</p><button className="btn mt-5" onClick={generate}>AI로 초안 쓰기</button></div>
          ) : (
            <>
              <Sections text={letter} locked={busy} onChange={(t) => { setLetter(t); setStatus(""); }} />
              <p className="no-print mt-5 text-soft" aria-live="polite">{busy ? "초안을 쓰고 있어요." : `공백 포함 ${plain.length.toLocaleString()}자`}{!busy && blanks > 0 && <span className="font-semibold text-part"> · 직접 채울 빈칸 {blanks}곳</span>} {status}</p>
              {!busy && <div className="no-print mt-4 flex flex-wrap gap-2">
                <button className="btn" onClick={() => save(letter)}>수정한 내용 저장</button>
                <button className="btn btn-line" onClick={() => navigator.clipboard.writeText(plain).then(() => setStatus("복사했어요."), () => setError("복사하지 못했어요. 직접 선택해 복사해 주세요."))}>전체 복사</button>
                <button className="btn btn-line" onClick={generate}>초안 다시 쓰기</button>
              </div>}
              <p className="no-print mt-4 text-sm text-soft">AI 초안에는 틀린 내용이 있을 수 있어요. 제출 전에 사실과 다른 부분을 꼭 고쳐 주세요.</p>
            </>
          )}
        </>
      )}
      {error && <p className="no-print mt-4 text-lack" role="alert">{error}</p>}
    </>
  );
}
// 공고와 자소서를 읽고 만든 예상 질문. 질문을 누르면 근거와 답변 방향이 열린다.
function InterviewTab({ saved, profile, letter, onSaved }: { saved: SavedDoc; profile: Profile; letter: string; onSaved: (i: Interview) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const now = InterviewSchema.safeParse(saved.interview);
  async function run() {
    setBusy(true); setError("");
    try {
      const interview: Interview = await (await postAI("interview", { jobId: saved.jobId, profile, letter: letter.slice(0, 8000) })).json();
      onSaved(interview);
      await saveDocument({ jobId: saved.jobId, jobTitle: saved.jobTitle, org: saved.org, interview }).catch(() => setError("질문은 만들었지만 계정에 저장하지 못했어요."));
    } catch (e) { setError(e instanceof Error ? e.message : "다시 시도해 주세요."); } finally { setBusy(false); }
  }
  return (
    <div className="mt-12">
      {busy ? <Reading>면접관이 물어볼 만한 것을 찾고 있어요.</Reading> : now.success ? (
        <>
          <ol className="border-b-[1.5px] border-ink">
            {now.data.questions.map((q, i) => (
              <li key={i} className="rise border-t-[1.5px] border-ink" style={{ "--i": i + 1 } as React.CSSProperties}>
                <details className="ask" open={i === 0}>
                  <summary className="flex cursor-pointer gap-5 py-6 lg:gap-9 lg:py-8"><span aria-hidden className="latin w-16 shrink-0 whitespace-nowrap text-4xl text-lamp lg:w-24 lg:text-5xl">Q{i + 1}</span><span className="serif text-[1.4rem] leading-snug lg:text-[1.9rem]">{q.question}</span></summary>
                  <dl className="grid gap-x-8 gap-y-5 pb-8 text-[17px] leading-8 lg:grid-cols-2 lg:pl-[7.25rem]"><div><dt className="font-semibold">왜 물어볼까</dt><dd className="text-soft">{q.why}</dd></div><div><dt className="font-semibold">이렇게 답해 보세요</dt><dd className="text-soft">{q.tip}</dd></div></dl>
                </details>
              </li>
            ))}
          </ol>
          <button className="btn btn-line mt-8" onClick={run}>질문 다시 만들기</button>
          <p className="mt-4 text-sm text-soft">AI가 예상한 질문이라 실제 면접과 다를 수 있어요.</p>
        </>
      ) : <div className="rise"><p className="text-xl">{letter ? "이 공고와 내 자소서를 읽고 예상 질문 5개를 만들어 드려요." : "이 공고와 내 스펙을 읽고 예상 질문 5개를 만들어 드려요."}</p><button className="btn mt-5" onClick={run}>면접 질문 받기</button></div>}
      {error && <p className="mt-4 text-lack" role="alert">{error}</p>}
    </div>
  );
}
// "## 제목" 줄로 나뉜 글을 항목별로 나눠 고친다. 저장할 때는 다시 한 덩어리로 합친다.
function Sections({ text, locked, onChange }: { text: string; locked: boolean; onChange: (t: string) => void }) {
  const parts = text.split(/^(?=## )/m).map((part, i, all) => { const m = part.match(/^## (.*)(?:\n|$)/); return { head: m?.[1]?.trim() ?? "", body: (m ? part.slice(m[0].length) : part).replace(i < all.length - 1 ? /\n\n$/ : /$^/, "") }; }).filter((x) => x.head || x.body.trim());
  const join = (at: number, body: string) => onChange(parts.map((x, i) => `${x.head ? `## ${x.head}\n` : ""}${i === at ? body : x.body}`).join("\n\n"));
  return (
    <div className="no-print mt-12">
      {parts.map((x, i) => (
        <label key={i} className="grid gap-x-16 gap-y-3 border-t-[1.5px] border-ink py-8 lg:grid-cols-[15rem_1fr] lg:py-10">
          <span><b className="serif block text-2xl lg:text-3xl">{x.head || "자소서"}</b><span className="mt-1 block text-soft">공백 포함 {x.body.length}자</span></span>
          <textarea className="block w-full max-w-[46rem] resize-none bg-transparent text-[18px] leading-[2] outline-none [field-sizing:content]" rows={7} readOnly={locked} value={x.body} onChange={(e) => join(i, e.target.value)} />
        </label>
      ))}
    </div>
  );
}
function Row({ name, children }: { name: string; children: React.ReactNode }) {
  return <section className="mt-6 grid gap-2 border-t border-line pt-4 sm:grid-cols-[7rem_1fr]"><h3 className="font-bold">{name}</h3><div>{children}</div></section>;
}
