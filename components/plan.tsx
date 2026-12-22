"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot } from "firebase/firestore";
import { updateDocument } from "@/lib/client";
import { db } from "@/lib/firebase";
import { todayStamp } from "@/lib/catalog";
import { dueText } from "@/lib/due";
import { DAY, STAGES, deadlineCalendar, planEntries, type PlanEntry } from "@/lib/plan";
import type { SavedDoc } from "@/lib/types";
import { ask } from "./ask";
import { Calendar } from "./calendar";
import { useAuth } from "./auth";
import { useJobs } from "./jobs-board";
import { PageHead } from "./type";

const filters = ["전체", ...STAGES] as const;

/* 달력에서는 모든 마감을 보고, 목록에서는 지원 상태별로 공고를 찾는다. */
export function Plan() {
  const { user } = useAuth();
  const { data } = useJobs();
  const [docs, setDocs] = useState<SavedDoc[] | null>(null);
  const [filter, setFilter] = useState<(typeof filters)[number]>("전체");
  const [today, setToday] = useState(todayStamp);
  const [attempt, setAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pending, setPending] = useState(new Set<string>());
  const [error, setError] = useState<{ id: string; message: string } | null>(null);

  useEffect(() => {
    const refresh = () => setToday(todayStamp());
    const timer = setTimeout(refresh, today + DAY - 9 * 3600_000 - Date.now() + 100);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [today]);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(collection(db, "users", user.uid, "documents"), { includeMetadataChanges: true }, (snapshot) => {
      const saved = snapshot.docs.filter((entry) => !entry.id.startsWith("_"));
      setDocs(saved.map((entry) => ({ ...(entry.data() as SavedDoc), jobId: entry.id })));
      setPending(new Set(saved.filter((entry) => entry.metadata.hasPendingWrites).map((entry) => entry.id)));
    }, () => setLoadFailed(true));
  }, [user, attempt]);
  const list = useMemo(() => planEntries(docs ?? [], data?.jobs ?? [], today), [docs, data, today]);
  const visible = filter === "전체" ? list : list.filter((entry) => entry.stage === filter);

  async function remove(d: SavedDoc) {
    if (!user || pending.has(d.jobId) || !(await ask("이 공고를 목록에서 지울까요?", "지우기", `${d.org}의 분석과 자소서도 함께 지워지고 되돌릴 수 없어요.`))) return;
    setError(null);
    try {
      await deleteDoc(doc(db, "users", user.uid, "documents", d.jobId));
    } catch { setError({ id: d.jobId, message: "삭제하지 못했어요. 다시 시도해 주세요." }); }
  }
  async function mark(d: SavedDoc) {
    if (!user || pending.has(d.jobId)) return;
    setError(null);
    try {
      await updateDocument(d.jobId, user.uid, { applied: !d.applied });
    } catch { setError({ id: d.jobId, message: "지원 상태를 저장하지 못했어요. 다시 시도해 주세요." }); }
  }

  return (
    <>
      <PageHead word="PORTFOLIO" title="자소서와 마감일" />
      {loadFailed && <div className="mt-6" role="alert">
        <p className="text-lack">저장한 공고를 불러오지 못했어요.</p>
        <button className="btn btn-sm mt-3" onClick={() => { setLoadFailed(false); setAttempt((n) => n + 1); }}>다시 불러오기</button>
      </div>}
      {!docs && !loadFailed && <p className="mt-10 text-soft" role="status">불러오는 중이에요…</p>}
      {docs?.length === 0 && <div className="rise mt-10"><p className="text-xl">아직 담은 공고가 없어요. 지원할 회사를 고르면 스펙업 AI 엔진과 함께 자소서를 쓸 수 있어요.</p><div className="mt-5 flex flex-wrap gap-3"><Link href="/pick" transitionTypes={["pick-prev"]} className="btn">추천받아 고르기</Link><Link href="/jobs" transitionTypes={["jobs-prev"]} className="btn btn-line">공고에서 고르기</Link></div></div>}
      {list.length > 0 && <>
        <Calendar list={list} today={today} onDownload={download} />
        <h2 className="display mt-24 text-3xl lg:mt-36 lg:text-5xl">담아 둔 공고</h2>
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="지원 현황별로 보기">
          {filters.map((stage) => {
            const count = stage === "전체" ? list.length : list.filter((entry) => entry.stage === stage).length;
            return (
              <button key={stage} className={`btn btn-sm ${stage === filter ? "" : "btn-line"}`} aria-pressed={stage === filter} onClick={() => setFilter(stage)}>
                {stage === "마감" ? "미지원 마감" : stage} {count}건
              </button>
            );
          })}
        </div>
        {!visible.length && <p role="status" className="mt-8 text-soft">이 상태의 공고가 없어요.</p>}
        <ul className="rows mt-8 lg:mt-12">
          {visible.map((d, i) => {
            const done = [["비교", !!d.analysis], ["자소서", d.written], ["면접 질문", d.interviewed], ["지원", !!d.applied]] as const;
            const over = d.stage === "마감";
            const needsInterview = d.written && !d.interviewed && !over;
            const editor = `/documents/${d.jobId}`;
            const saving = pending.has(d.jobId);
            return (
              <li key={d.jobId} id={`plan-${d.jobId}`} className="rise scroll-mt-24" style={{ "--i": Math.min(i, 9) + 5 } as React.CSSProperties}>
                <div className={`row grid gap-x-10 gap-y-4 py-7 lg:grid-cols-[12rem_1fr_15rem] lg:items-center ${over ? "opacity-60" : ""}`}>
                  <span className="day whitespace-nowrap font-letter text-[3.2rem] leading-none tracking-[-0.06em] lg:text-[4.8rem]">{[...(d.end ? dueText(d.end) : "미정")].map((c, n) => <span key={n} style={{ "--n": n } as React.CSSProperties}>{c}</span>)}</span>
                  <div className="min-w-0">
                    <Link href={`/jobs/${d.jobId}`} className="serif block text-[1.45rem] leading-snug lg:text-[2.1rem]">{d.jobTitle}</Link>
                    <p className="mt-1.5 text-soft">{d.org}{d.analysis && ` · 조건 일치도 ${d.analysis.score}`}</p>
                    <ol className="steps mt-5">{done.map(([k, v]) => <li key={k} data-done={v}>{k}<span className="sr-only"> {v ? "완료" : "전"}</span></li>)}</ol>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:flex-col lg:items-end">
                    <Link href={editor} className="btn btn-sm">{d.written ? "자소서 보기" : "자소서 쓰기"}</Link>
                    {needsInterview && <Link href={`${editor}?tab=interview`} className="btn btn-sm btn-line">면접 질문 받기</Link>}
                    <span className="flex gap-2 text-[15px]">
                      <button className="min-h-11 px-2 underline underline-offset-4" disabled={saving || loadFailed} aria-pressed={!!d.applied} onClick={() => mark(d)}>
                        {saving ? "저장 중" : d.applied ? "지원 표시 취소" : "지원했어요"}
                      </button>
                      <button className="min-h-11 px-2 text-lack" disabled={saving || loadFailed} onClick={() => remove(d)}>삭제</button>
                    </span>
                    {error?.id === d.jobId && <p className="text-sm text-lack" role="alert">{error.message}</p>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </>}
    </>
  );
}

// 마감일마다 하루 전 알림이 있는 일정 파일을 만든다.
function download(list: PlanEntry[]) {
  const url = URL.createObjectURL(new Blob([deadlineCalendar(list)], { type: "text/calendar;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "specup-deadlines.ics" });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
