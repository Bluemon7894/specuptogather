"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDoc, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { postAI, saveDocument } from "@/lib/client";
import type { SavedDoc } from "@/lib/types";
import { useAuth } from "./auth";
import { Reading } from "./reading";
import { PageHead, Type } from "./type";

const LOAD_ERROR = "저장된 내용을 불러오지 못했어요. 새로고침해 주세요.";

export function DocumentList() {
  const { user } = useAuth();
  const [docs, setDocs] = useState<SavedDoc[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!user) return;
    getDocs(query(collection(db, "users", user.uid, "documents"), orderBy("updatedAt", "desc")))
      .then((s) => setDocs(s.docs.map((d) => d.data() as SavedDoc))).catch(() => setError(LOAD_ERROR));
  }, [user]);
  async function remove(d: SavedDoc) {
    if (!user || !confirm(`‘${d.jobTitle}’의 분석과 자소서를 삭제할까요? 되돌릴 수 없어요.`)) return;
    try {
      await deleteDoc(doc(db, "users", user.uid, "documents", d.jobId));
      setDocs((all) => all?.filter((x) => x.jobId !== d.jobId) ?? null);
    } catch { setError("삭제하지 못했어요. 다시 시도해 주세요."); }
  }
  return (
    <>
      <PageHead word="LETTERS" title="내 자소서" />
      {error && <p className="mt-4 text-lack" role="alert">{error}</p>}
      {!docs && !error && <p className="mt-6 text-soft" role="status">불러오는 중이에요…</p>}
      {docs?.length === 0 && <div className="rise mt-10"><p className="text-xl">아직 저장된 자소서가 없어요.</p><Link href="/jobs" className="btn mt-5">공고 고르러 가기</Link></div>}
      <ul className="rows mt-16">
        {docs?.map((d, i) => (
          <li key={d.jobId} className="rise" style={{ "--i": Math.min(i, 10) + 1 } as React.CSSProperties}><div className="row flex items-center gap-6 py-7">
            <Link href={d.letter ? `/documents/${d.jobId}` : `/jobs/${d.jobId}`} className="min-w-0 flex-1">
              <span className="block text-[1.45rem] serif leading-snug lg:text-[2.3rem]">{d.jobTitle}</span><span className="mt-1.5 block text-soft">{d.org}</span>
              <span className="block text-soft">{d.letter ? "자소서 작성됨" : "분석만 완료"}{d.analysis && ` · 조건 일치도 ${d.analysis.score}`}</span>
            </Link>
            <button className="min-h-11 px-2 text-sm text-lack" onClick={() => remove(d)}>삭제</button></div>
          </li>
        ))}
      </ul>
    </>
  );
}

export function LetterEditor({ jobId }: { jobId: string }) {
  const { user, profile } = useAuth();
  const [saved, setSaved] = useState<SavedDoc | null | undefined>();
  const [letter, setLetter] = useState("");
  const [tab, setTab] = useState<"letter" | "resume">("letter");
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
    if (!saved || (letter && !confirm("지금 자소서를 새 초안으로 바꿀까요?"))) return;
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
        <p className="mt-3 text-soft">{saved.org}</p>
        <Type lines={[saved.jobTitle]} className="mt-1 text-[clamp(2rem,4.4vw,3.8rem)]" />
        <div className="rise mt-9 flex gap-2" role="group" aria-label="문서 종류">
          {([["letter", "자소서"], ["resume", "이력서"]] as const).map(([k, name]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} className={`btn btn-sm ${tab === k ? "" : "btn-line"}`}>{name}</button>)}
        </div>
      </div>
      {tab === "resume" ? (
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
