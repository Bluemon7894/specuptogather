"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { postAI, updateDocument } from "@/lib/client";
import { createLetterSaver, EMPTY, hasBody, plainLetter, readSections, writeSections, type SaveState } from "@/lib/letter";
import { InterviewSchema, isProfileReady, type Interview, type Profile, type SavedDoc } from "@/lib/types";
import { dueText } from "@/lib/due";
import { ask } from "./ask";
import { AssistBar } from "./assist";
import { useAuth } from "./auth";
import { Reading } from "./reading";
import { glide } from "./smooth";
import { still } from "./typed";
import { Type, pull } from "./type";

const LOAD_ERROR = "저장된 내용을 불러오지 못했어요. 새로고침해 주세요.";
const TABS = [["letter", "자소서"], ["interview", "면접 질문"], ["resume", "이력서"]] as const;

export function LetterEditor({ jobId }: { jobId: string }) {
  const { user, profile, beforeLogout } = useAuth();
  const uid = user?.uid;
  const [saved, setSaved] = useState<SavedDoc | null | undefined>();
  const [letter, setLetter] = useState("");
  const query = useSearchParams();
  const tab = TABS.find(([key]) => key === query.get("tab"))?.[0] ?? "letter";
  const [status, setStatus] = useState<SaveState>("idle");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const skip = useRef(false);
  const ready = isProfileReady(profile);
  const generation = useRef<AbortController | null>(null);
  const saver = useMemo(() => createLetterSaver(async (text) => {
    if (!uid) throw new Error("로그인이 필요해요.");
    await updateDocument(jobId, uid, { letter: text });
  }, setStatus), [jobId, uid]);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    getDoc(doc(db, "users", uid, "documents", jobId)).then((s) => {
      if (!alive) return;
      const d = s.exists() ? { ...s.data(), jobId } as SavedDoc : null;
      setSaved(d); setLetter(d?.letter || EMPTY);
    }).catch(() => { if (alive) { setSaved(null); setError(LOAD_ERROR); } });
    return () => { alive = false; };
  }, [uid, jobId]);

  // 화면을 떠나거나 로그아웃하면 자동 저장 대기 시간을 건너뛴다.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (saver.isDirty()) e.preventDefault();
    };
    const flush = () => { void saver.flush(); };
    const onVisibility = () => { if (document.hidden) flush(); };
    beforeLogout.current = async () => {
      if (!saver.isDirty()) return true;
      const saved = await Promise.race([saver.flush(), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3500))]);
      return saved || ask("저장을 확인하지 못했어요. 로그아웃할까요?", "로그아웃", "마지막에 쓴 내용이 사라질 수 있어요.");
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", flush);
    return () => {
      generation.current?.abort();
      beforeLogout.current = null;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [beforeLogout, saver]);

  if (saved === undefined) return <p className="text-soft" role="status">불러오는 중이에요…</p>;
  if (!saved) return <div><p className="text-2xl">{error || "공고를 달력에 담으면 자소서를 쓸 수 있어요."}</p><Link href={`/jobs/${jobId}`} className="btn mt-5">공고 보기</Link></div>;

  function setTab(next: string) {
    const url = new URL(location.href);
    if (next === "letter") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  }

  function change(text: string) {
    setLetter(text);
    setCopied(false);
    setError("");
    saver.stage(text);
  }

  async function generate() {
    if (!saved || !ready || busy) return;
    if (letter !== EMPTY && !(await ask("지금 자소서를 새 초안으로 바꿀까요?", "새로 쓰기", "직접 쓴 내용과 추가한 문항이 사라져요."))) return;
    const controller = new AbortController();
    generation.current = controller;
    const before = letter;
    setBusy(true); setError(""); setCopied(false); setLetter(""); skip.current = false;
    try {
      const gaps = saved.analysis?.requirements.filter((r) => r.status !== "충족").map((r) => `${r.name}: ${r.reason}`.slice(0, 300)) ?? [];
      const res = await postAI("letter", { jobId, profile, gaps: gaps.slice(0, 20) }, controller.signal);
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      // 글은 덩어리로 도착하지만 화면에는 고른 속도로 써 내려간다. 화면이 가려져 있으면 기다리지 않고 다 보여 준다.
      let text = "", shown = 0, ended = false, caughtUp = () => {};
      const pen = setInterval(() => {
        if (controller.signal.aborted) return caughtUp();
        shown = skip.current || still() ? text.length : Math.min(text.length, shown + (text.length - shown > 1800 ? 8 : 5));
        setLetter(text.slice(0, shown));
        if (ended && shown >= text.length) caughtUp();
      }, 33);
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          text += value;
        }
        ended = true;
        await new Promise<void>((r) => { caughtUp = r; });
      } finally { clearInterval(pen); }
      if (controller.signal.aborted) return;
      if (!hasBody(text)) throw new Error("자소서 본문을 받지 못했어요. 다시 시도해 주세요.");
      change(text);
      void saver.flush();
    } catch (e) {
      setLetter(before);
      if (controller.signal.aborted) return;
      setError(e instanceof Error && !/network|fetch|stream/i.test(e.message) ? e.message : "자소서를 끝까지 쓰지 못했어요. 다시 시도해 주세요.");
    } finally { setBusy(false); generation.current = null; }
  }
  async function clear() {
    if (!(await ask("기본 네 문항으로 초기화할까요?", "초기화", "작성한 내용과 추가한 문항이 모두 사라져요."))) return;
    change(EMPTY);
    void saver.flush();
    document.querySelector<HTMLTextAreaElement>("textarea.write")?.focus();
  }
  const blanks = letter.match(/\[[^\]]+\]/g)?.length ?? 0;
  const plain = plainLetter(letter);

  async function copyLetter() {
    try {
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      setError("");
    } catch {
      setError("복사하지 못했어요. 글을 선택해 복사해 주세요.");
    }
  }
  function exportText() {
    const url = URL.createObjectURL(new Blob([plain], { type: "text/plain;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "자기소개서.txt" });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  return (
    <>
      <div className="no-print">
        <Link href={`/jobs/${jobId}`} className="link">공고로 돌아가기</Link>
        <p aria-hidden lang="en" style={pull("P")} className="latin mt-4 whitespace-nowrap text-[12vw] lg:text-[8.4vw]">PORTFOLIO</p>
        <p className="mt-7 text-soft lg:mt-10">{saved.org}</p>
        <Type lines={[saved.jobTitle]} className="mt-1 text-[clamp(2rem,4.4vw,3.8rem)]" />
        <div className="rise mt-9 flex flex-wrap gap-2" role="group" aria-label="문서 종류">
          {TABS.map(([k, name]) => <button key={k} disabled={busy} aria-pressed={tab === k} onClick={() => setTab(k)} className={`btn btn-sm ${tab === k ? "" : "btn-line"}`}>{name}</button>)}
        </div>
      </div>
      <div className={tab === "resume" || !ready ? "" : "grid items-start gap-x-16 gap-y-16 xl:grid-cols-[minmax(0,1fr)_19rem] print:block"}>
      <div className="min-w-0">
      {tab !== "letter" && !ready ? (
        <div className="mt-10">
          <p className="text-xl">전공과 자격증, 기술, 경험 등을 등록하면 이 기능을 사용할 수 있어요.</p>
          <Link href="/profile" className="btn mt-5">스펙 등록하기</Link>
        </div>
      ) : tab === "interview" && ready ? (
        <InterviewTab saved={saved} profile={profile} letter={hasBody(letter) ? letter : ""} onSaved={(interview) => setSaved({ ...saved, interview })} />
      ) : tab === "resume" && profile ? (
        <>
          <article className="paper print-area mt-8 max-w-[58rem] p-8 lg:p-14">
            <h2 className="display text-4xl">이력서</h2>
            <p className="mt-1 text-soft">지원 공고: {saved.org}, {saved.jobTitle}</p>
            <Row name="전공">{profile.major} 계열</Row>
            <Row name="자격증">{profile.certificates.join(", ") || "없음"}</Row>
            <Row name="보유 기술">{profile.skills.join(", ") || "없음"}</Row>
            <Row name="경험">{profile.experiences.length ? profile.experiences.map((x, i) => <div key={i} className="mb-4"><b>{x.title}</b> <span className="text-soft">{x.period}</span><p className="whitespace-pre-line">{x.description}</p></div>) : "없음"}</Row>
            {profile.awards.length > 0 && <Row name="수상">{profile.awards.map((x, i) => <div key={i} className="mb-3"><b>{x.title}</b> <span className="text-soft">{x.date}</span>{x.description && <p className="whitespace-pre-line">{x.description}</p>}</div>)}</Row>}
          </article>
          <button className="btn no-print mt-5" onClick={() => window.print()}>인쇄하거나 PDF로 저장</button>
        </>
      ) : (
        <>
          {busy && !letter ? (
            <div className="mt-12"><Reading>경험을 읽고 첫 문장을 고르고 있어요.</Reading></div>
          ) : (
            <>
              <div className="no-print rise mt-12 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
                {ready ? <p className="max-w-xl text-lg leading-relaxed lg:text-xl">{busy ? "스펙업 AI 엔진이 네 항목의 초안을 쓰고 있어요. 다 쓰면 바로 고칠 수 있어요." : "막히는 항목은 아래에서 AI에게 질문하거나 초안을 부탁해 보세요."}</p>
                  : <p className="text-soft">지금 바로 작성하고 저장할 수 있어요. AI의 도움이 필요하면 <Link className="font-semibold underline" href="/profile">스펙을 등록해 주세요.</Link></p>}
                {busy && <button className="btn btn-sm btn-line" onClick={() => { skip.current = true; }}>바로 다 보기</button>}
                {!busy && <div className="flex flex-wrap gap-2">
                  {letter !== EMPTY && <button className="btn btn-sm btn-line" onClick={clear}>기본 문항으로 초기화</button>}
                  {ready && <button className="btn btn-sm btn-line" onClick={generate}>AI로 기본 네 문항 쓰기</button>}
                </div>}
              </div>
              <Sections text={letter} locked={busy} onChange={change} help={(section, text, onApply) => ready ? <AssistBar jobId={jobId} profile={profile} section={section} text={text} onApply={onApply} /> : null} />
              <p className="no-print mt-5 text-soft" aria-live="polite">
                {busy ? "초안을 쓰고 있어요." : `제목과 공백 포함 ${plain.length.toLocaleString()}자`}
                {!busy && blanks > 0 && <span className="font-semibold text-part"> · 직접 채울 빈칸 {blanks}곳</span>}
                {status === "pending" && " · 저장하는 중이에요."}
                {status === "saved" && " · 저장했어요."}
                {copied && " · 복사했어요."}
              </p>
              {!busy && <div className="no-print mt-4 flex flex-wrap gap-2">
                <button className="btn" onClick={() => { saver.stage(letter); void saver.flush(); }}>지금 저장</button>
                <button className="btn btn-line" disabled={!plain} onClick={copyLetter}>전체 복사</button>
                <button className="btn btn-line" disabled={!plain} onClick={exportText}>텍스트 파일 저장</button>
                <button className="btn btn-line" disabled={!plain} onClick={() => window.print()}>인쇄하거나 PDF로 저장</button>
              </div>}
              <p className="no-print mt-4 text-sm text-soft">수정한 내용은 자동으로 저장돼요. 답변이 없는 문항은 복사와 파일 저장에서 빠져요.{ready && " 제출 전에 AI가 쓴 글에서 사실과 다른 부분을 꼭 고쳐 주세요."}</p>
              <article className="hidden whitespace-pre-wrap print:block">{plain}</article>
            </>
          )}
        </>
      )}
      {status === "failed" && <p className="no-print mt-4 text-lack" role="alert">{SAVE_ERROR}</p>}
      {error && <p className="no-print mt-4 text-lack" role="alert">{error}</p>}
      </div>
      {tab !== "resume" && ready && <Beside saved={saved} profile={profile} />}
      </div>
    </>
  );
}
// 글을 쓰는 동안 옆에 두고 보는 공고 조건과 경험.
function Beside({ saved, profile }: { saved: SavedDoc; profile: Profile }) {
  const wants = saved.analysis?.requirements.slice(0, 6) ?? [], made = [...profile.certificates, ...profile.skills].slice(0, 8);
  return (
    <aside className="no-print rise xl:sticky xl:top-28 xl:mt-12" aria-label="쓰면서 참고하기" style={{ "--i": 4 } as React.CSSProperties}>
      {saved.end && <p className="serif border-t-[1.5px] border-ink pt-4 text-[3.4rem] leading-none text-lamp">{dueText(saved.end)}</p>}
      <h2 className="mt-7 text-lg font-bold">공고가 보는 조건</h2>
      {wants.length ? <ul className="mt-2">{wants.map((x, i) => <li key={i} className="flex justify-between gap-4 border-t border-line py-2.5 text-[15px] leading-snug"><span>{x.name}</span><b className={`shrink-0 ${x.status === "충족" ? "text-lamp" : x.status === "부족" ? "text-lack" : "text-part"}`}>{x.status}</b></li>)}</ul>
        : <p className="mt-2 text-[15px] text-soft">먼저 비교해 두면 여기에 조건이 정리돼요. <Link href={`/jobs/${saved.jobId}#compare`} className="whitespace-nowrap font-semibold text-ink underline underline-offset-4">비교하러 가기</Link></p>}
      <h2 className="mt-9 text-lg font-bold">꺼내 쓸 수 있는 경험</h2>
      <ul className="mt-2">{[...profile.experiences.slice(0, 5), ...profile.awards.slice(0, 3).map((x) => ({ title: x.title, period: x.date }))].filter((x) => x.title).map((x, i) => <li key={i} className="border-t border-line py-2.5 text-[15px] leading-snug"><b className="font-semibold">{x.title}</b><span className="block text-soft">{x.period}</span></li>)}</ul>
      {made.length > 0 && <p className="border-t border-line pt-2.5 text-[15px] leading-relaxed text-soft">{made.join(", ")}</p>}
    </aside>
  );
}
// 공고와 자소서를 읽고 만든 예상 질문. 질문을 누르면 근거와 답변 방향이 열린다.
function InterviewTab({ saved, profile, letter, onSaved }: { saved: SavedDoc; profile: Profile; letter: string; onSaved: (i: Interview) => void }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const now = InterviewSchema.safeParse(saved.interview);
  async function run() {
    if (!user) return;
    setBusy(true); setError("");
    try {
      const interview: Interview = await (await postAI("interview", { jobId: saved.jobId, profile, letter: letter.slice(0, 8000) })).json();
      onSaved(interview);
      await updateDocument(saved.jobId, user.uid, { interview }).catch(() => setError("질문은 만들었지만 계정에 저장하지 못했어요."));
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
                  <dl className="grid gap-x-8 gap-y-5 pb-8 text-[17px] leading-8 lg:grid-cols-2 lg:pl-[8.25rem]"><div><dt className="font-semibold">왜 물어볼까</dt><dd className="text-soft">{q.why}</dd></div><div><dt className="font-semibold">이렇게 답해 보세요</dt><dd className="text-soft">{q.tip}</dd></div></dl>
                </details>
              </li>
            ))}
          </ol>
          <button className="btn btn-line mt-8" onClick={run}>질문 다시 만들기</button>
          <p className="mt-4 text-sm text-soft">스펙업 AI 엔진이 예상한 질문이라 실제 면접과 다를 수 있어요.</p>
        </>
      ) : <div className="rise"><p className="text-xl">{letter ? "이 공고와 자소서를 함께 읽고 예상 질문 5개를 만들어 드려요." : "이 공고와 등록한 스펙을 읽고 예상 질문 5개를 만들어 드려요."}</p><button className="btn mt-5" onClick={run}>면접 질문 받기</button></div>}
      {error && <p className="mt-4 text-lack" role="alert">{error}</p>}
    </div>
  );
}
const SAVE_ERROR = "계정에 저장하지 못했어요. 내용을 복사해 둔 뒤 다시 저장해 주세요.";
const HINT: Record<string, string> = {
  "지원동기": "이 회사와 이 일을 고른 까닭을 직접 써 보세요. 한 줄만 써도 괜찮아요.",
  "직무 역량": "이 일에 바로 쓸 수 있는 자격증이나 기술을 써 보세요.",
  "실습·프로젝트 경험": "어떤 문제가 있었고, 무엇을 했고, 어떻게 됐는지 순서대로 써 보세요.",
  "입사 후 계획": "들어가서 무엇부터 배우고 해 보고 싶은지 써 보세요.",
};
// "## 제목" 줄로 나뉜 글을 항목별로 나눠 고친다. 저장할 때는 다시 한 덩어리로 합친다.
function Sections({ text, locked, onChange, help }: { text: string; locked: boolean; onChange: (t: string) => void; help: (section: string, text: string, onApply: (t: string) => void) => React.ReactNode }) {
  const parts = readSections(text);
  const [newSection, setNewSection] = useState("");
  const [structure, setStructure] = useState(0);
  // 항목이 새로 시작되면 따라 내려간다. 직접 스크롤하면 더 따라가지 않는다.
  const follow = useRef(true), box = useRef<HTMLDivElement>(null), count = parts.length;
  useEffect(() => {
    if (!locked) return;
    follow.current = true;
    const stop = () => { follow.current = false; };
    addEventListener("wheel", stop, { passive: true }); addEventListener("touchmove", stop, { passive: true });
    return () => { removeEventListener("wheel", stop); removeEventListener("touchmove", stop); };
  }, [locked]);
  useEffect(() => {
    const at = box.current?.children[count - 1];
    if (locked && follow.current && at && !still()) glide(scrollY + at.getBoundingClientRect().top - 130);
  }, [locked, count]);
  function join(at: number, body: string) {
    onChange(writeSections(parts.map((part, i) => i === at ? { ...part, body } : part)));
  }
  function add(e: React.FormEvent) {
    e.preventDefault();
    const head = newSection.trim();
    if (!head) return;
    onChange(writeSections([...parts, { head, body: "" }]));
    setNewSection("");
    requestAnimationFrame(() => box.current?.querySelectorAll<HTMLTextAreaElement>("textarea.write")[count]?.focus());
  }
  async function remove(index: number) {
    const { head, body } = parts[index];
    if (body.trim() && !(await ask(`‘${head || "자소서"}’ 문항을 지울까요?`, "지우기", "작성한 답변도 함께 사라져요."))) return;
    onChange(writeSections(parts.filter((_, i) => i !== index)));
    setStructure((value) => value + 1);
  }
  return (
    <div ref={box} className="no-print mt-8">
      {parts.map((x, i) => (
        <section key={`${structure}-${i}-${x.head}`} className="grid gap-x-16 gap-y-3 border-t-[1.5px] border-ink py-8 lg:grid-cols-[15rem_1fr] lg:py-10">
          <div>
            <h2 id={`part-${i}`} className="serif text-2xl lg:text-3xl">{x.head || "자소서"}</h2>
            <p className="mt-1 text-soft">공백 포함 {x.body.length}자 · 제외 {x.body.replace(/\s/g, "").length}자</p>
            {!locked && count > 1 && <button type="button" className="min-h-11 text-sm text-lack" aria-label={`${x.head || "자소서"} 문항 삭제`} onClick={() => remove(i)}>문항 삭제</button>}
          </div>
          <div className="min-w-0">
            {locked ? <p aria-hidden className="write whitespace-pre-line">{x.body}{i === count - 1 && <i className="pen" />}</p> : <textarea aria-labelledby={`part-${i}`} className="write" placeholder={HINT[x.head] ?? "여기에 직접 써 보세요."} value={x.body} onChange={(e) => join(i, e.target.value)} />}
            {!locked && help(x.head || "자소서", x.body, (t) => join(i, t))}
          </div>
        </section>
      ))}
      {!locked && (
        <form className="flex items-end gap-3 border-t border-line pt-4" onSubmit={add}>
          <label className="min-w-0 flex-1">
            <span className="label">공고에서 요구하는 추가 문항</span>
            <input className="field" maxLength={60} value={newSection} onChange={(e) => setNewSection(e.target.value)} placeholder="예: 문제 해결 경험" />
          </label>
          <button className="btn btn-sm btn-line" disabled={!newSection.trim()}>문항 추가</button>
        </form>
      )}
    </div>
  );
}
function Row({ name, children }: { name: string; children: React.ReactNode }) {
  return <section className="mt-6 grid gap-2 border-t border-line pt-4 sm:grid-cols-[7rem_1fr]"><h3 className="font-bold">{name}</h3><div>{children}</div></section>;
}
