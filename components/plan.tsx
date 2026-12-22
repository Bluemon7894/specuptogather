"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { collection, deleteDoc, doc, getDocs, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { saveDocument } from "@/lib/client";
import { daysLeft } from "@/lib/catalog";
import { dueText } from "@/lib/due";
import type { SavedDoc } from "@/lib/types";
import { ask } from "./ask";
import { useAuth } from "./auth";
import { useJobs } from "./jobs-board";
import { PageHead } from "./type";

const DAY = 86400_000, WEEK = ["월", "화", "수", "목", "금", "토", "일"];
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10).replaceAll("-", "");

/* 담은 공고의 마감 달력과 할 일. 비교, 자소서, 면접 질문, 지원 순서로 다음에 할 일 하나를 알려 준다. */
export function Plan() {
  const { user } = useAuth();
  const { data } = useJobs();
  const [docs, setDocs] = useState<SavedDoc[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!user) return;
    getDocs(query(collection(db, "users", user.uid, "documents"))).then((s) => setDocs(s.docs.map((d) => d.data() as SavedDoc))).catch(() => setError("저장된 내용을 불러오지 못했어요. 새로고침해 주세요."));
  }, [user]);
  // 마감일 없이 저장했던 예전 기록은 공고 목록에서 마감일을 찾아 채운다.
  const list = useMemo(() => {
    const ends = new Map(data?.jobs.map((j) => [j.id, j.end]));
    const past = (d: SavedDoc) => (daysLeft(d.end ?? "") ?? 0) < 0;
    return (docs ?? []).map((d) => ({ ...d, end: d.end || ends.get(d.jobId) || "" })).sort((a, b) => Number(past(a)) - Number(past(b)) || (a.end || "9").localeCompare(b.end || "9"));
  }, [docs, data]);

  async function remove(d: SavedDoc) {
    if (!user || !(await ask("이 공고를 목록에서 지울까요?", "지우기", `${d.org}의 분석과 자소서도 함께 지워지고 되돌릴 수 없어요.`))) return;
    try {
      await deleteDoc(doc(db, "users", user.uid, "documents", d.jobId));
      setDocs((all) => all?.filter((x) => x.jobId !== d.jobId) ?? null);
    } catch { setError("삭제하지 못했어요. 다시 시도해 주세요."); }
  }
  async function mark(d: SavedDoc) {
    const applied = !d.applied;
    const put = (v: boolean) => setDocs((all) => all?.map((x) => (x.jobId === d.jobId ? { ...x, applied: v } : x)) ?? null);
    put(applied); setError("");
    try { await saveDocument({ jobId: d.jobId, jobTitle: d.jobTitle, org: d.org, applied }); } catch { put(!applied); setError("저장하지 못했어요. 다시 시도해 주세요."); }
  }

  return (
    <>
      <PageHead word="PORTFOLIO" title="내 자소서와 마감일" />
      {error && <p className="mt-6 text-lack" role="alert">{error}</p>}
      {!docs && !error && <p className="mt-10 text-soft" role="status">불러오는 중이에요…</p>}
      {docs?.length === 0 && <div className="rise mt-10"><p className="text-xl">아직 담은 공고가 없어요. 공고를 담으면 마감일이 달력에 표시돼요.</p><Link href="/jobs" className="btn mt-5">공고 고르러 가기</Link></div>}
      {list.length > 0 && <>
        <Calendar list={list} />
        <ul className="rows mt-20 lg:mt-28">
          {list.map((d, i) => {
            const done = [["비교", !!d.analysis], ["자소서", !!d.letter], ["면접 질문", !!d.interview], ["지원", !!d.applied]] as const;
            const over = (daysLeft(d.end) ?? 0) < 0;
            const next = !d.analysis ? [`/jobs/${d.jobId}#compare`, "내 스펙과 비교하기"] : !d.letter ? [`/documents/${d.jobId}`, "자소서 쓰기"] : [`/documents/${d.jobId}`, d.interview ? "자소서 보기" : "면접 질문 받기"];
            return (
              <li key={d.jobId} id={`plan-${d.jobId}`} className="rise scroll-mt-24" style={{ "--i": Math.min(i, 9) + 5 } as React.CSSProperties}>
                <div className={`row grid gap-x-10 gap-y-4 py-7 lg:grid-cols-[12rem_1fr_15rem] lg:items-center ${over ? "opacity-60" : ""}`}>
                  <span className="day whitespace-nowrap font-letter text-[3.2rem] leading-none tracking-[-0.06em] lg:text-[4.8rem]">{[...(d.end ? dueText(d.end) : "미정")].map((c, n) => <span key={n} style={{ "--n": n } as React.CSSProperties}>{c}</span>)}</span>
                  <div className="min-w-0">
                    <Link href={`/jobs/${d.jobId}`} className="serif block text-[1.45rem] leading-snug lg:text-[2.1rem]">{d.jobTitle}</Link>
                    <p className="mt-1.5 text-soft">{d.org}{d.analysis && ` · 조건 일치도 ${d.analysis.score}`}</p>
                    <ol className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">{done.map(([k, v]) => <li key={k} className={v ? "font-semibold text-lamp" : "text-soft"}>{k} {v ? "완료" : "전"}</li>)}</ol>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:flex-col lg:items-end">
                    <Link href={next[0]} className="btn btn-sm">{next[1]}</Link>
                    <span className="flex gap-2 text-[15px]"><button className="min-h-11 px-2 underline underline-offset-4" aria-pressed={!!d.applied} onClick={() => mark(d)}>{d.applied ? "지원 취소 표시" : "지원했어요"}</button><button className="min-h-11 px-2 text-lack" onClick={() => remove(d)}>삭제</button></span>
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

// 이번 주 월요일부터 4주. 마감이 있는 날은 파란색으로 채운다.
function Calendar({ list }: { list: SavedDoc[] }) {
  const today = Date.parse(new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10));
  const from = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY;
  const upcoming = list.filter((d) => (daysLeft(d.end ?? "") ?? -1) >= 0);
  return (
    <section className="rise mt-12 lg:mt-16" aria-label="마감 달력" style={{ "--i": 5 } as React.CSSProperties}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <p className="text-lg lg:text-xl">{upcoming[0] ? <>가장 가까운 마감은 <b className="text-lamp">{upcoming[0].org} {dueText(upcoming[0].end!)}</b></> : "앞으로 마감할 공고가 없어요."}</p>
        {upcoming.length > 0 && <button className="btn btn-line btn-sm" onClick={() => download(upcoming)}>휴대폰 달력에 넣기</button>}
      </div>
      <div className="grid grid-cols-7 border-l border-t border-line">
        {WEEK.map((w) => <span key={w} className="border-b border-r border-line py-2 text-center text-sm text-soft">{w}</span>)}
        {Array.from({ length: 28 }, (_, i) => {
          const t = from + i * DAY, date = new Date(t), hits = list.filter((d) => d.end === ymd(t)), first = date.getUTCDate() === 1 || i === 0;
          const inner = <><span className={`serif text-xl leading-none lg:text-4xl ${t === today ? "underline decoration-2 underline-offset-8" : ""}`}>{first ? <>{date.getUTCMonth() + 1}<small className="text-[.6em]">월 </small></> : null}{date.getUTCDate()}</span>{hits.length > 0 && <><span className="mt-auto hidden truncate text-sm font-semibold lg:block">{hits[0].org}</span><span className="mt-auto text-xs font-semibold lg:text-sm">{hits.length > 1 ? `${hits.length}건 마감` : "마감"}</span></>}{t === today && <span className="sr-only">오늘</span>}</>;
          const cls = "flex min-h-[4.6rem] min-w-0 flex-col gap-1 border-b border-r border-line p-1.5 lg:min-h-32 lg:p-3";
          return hits.length ? <a key={i} href={`#plan-${hits[0].jobId}`} className={`${cls} bg-lamp text-white`}>{inner}</a> : <div key={i} className={`${cls} ${t < today ? "text-soft/50" : ""}`}>{inner}</div>;
        })}
      </div>
    </section>
  );
}

// 마감일마다 하루 전 알림이 있는 일정 파일을 만든다.
function download(list: SavedDoc[]) {
  const safe = (s: string) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\s+/g, " ").slice(0, 60);
  const next = (d: string) => ymd(Date.parse(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`) + DAY);
  const events = list.map((d) => ["BEGIN:VEVENT", `UID:${d.jobId}@specuptogather`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART;VALUE=DATE:${d.end}`, `DTEND;VALUE=DATE:${next(d.end!)}`, `SUMMARY:${safe(`${d.org} 접수 마감`)}`, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Reminder", "TRIGGER:-PT15H", "END:VALARM", "END:VEVENT"].join("\r\n"));
  const url = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SpecUpTogether//KO", ...events, "END:VCALENDAR", ""].join("\r\n")], { type: "text/calendar;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "specup-deadlines.ics" });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
