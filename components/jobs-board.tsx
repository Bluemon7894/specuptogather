"use client";
import Link from "next/link";
import { ViewTransition, useEffect, useMemo, useState } from "react";
import { useAuth } from "./auth";
import { tilting } from "./tilt";
import { MAJOR_NAMES, REGIONS, daysLeft, label, matchesMajor } from "@/lib/catalog";
import type { Job, JobsResponse } from "@/lib/types";

let memory: Promise<JobsResponse> | null = null;
function loadJobs() {
  memory ??= fetch("/api/jobs").then((r) => {
    if (!r.ok) throw new Error();
    return r.json() as Promise<JobsResponse>;
  }).catch((e) => { memory = null; throw e; });
  return memory;
}
function useJobs() {
  const [data, setData] = useState<JobsResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    loadJobs().then((d) => alive && setData(d), () => alive && setFailed(true));
    return () => { alive = false; };
  }, [attempt]);
  return { data, failed, retry: () => { setFailed(false); setAttempt((n) => n + 1); } };
}
const byDeadline = (a: Job, b: Job) => (a.end || "9").localeCompare(b.end || "9");

export function Deadline({ end }: { end: string }) {
  const d = daysLeft(end);
  if (d === null) return <span className="text-sm text-soft">마감일 확인</span>;
  return <span className={`shrink-0 font-bold ${d <= 3 ? "text-lack" : "text-ink"}`}>{d < 0 ? "마감" : d === 0 ? "오늘 마감" : `D-${d}`}</span>;
}

function JobCard({ job, match, order = 0 }: { job: Job; match?: boolean; order?: number }) {
  return (
    <div className="rise h-full" style={{ "--i": Math.min(order, 11) } as React.CSSProperties}>
    <ViewTransition name={`job-${job.id}`} share="sheet" default="none">
    <Link href={`/jobs/${job.id}`} {...tilting} className="card tilt flex h-full min-h-56 flex-col p-6 text-ink">
      <span className="flex justify-between gap-3"><span className="font-semibold text-soft">{job.org}</span><Deadline end={job.end} /></span>
      <span className="mt-3 line-clamp-3 text-xl font-bold leading-snug">{job.title}</span>
      <span className="mt-4 flex flex-wrap gap-1.5">
        {match && <span className="tag !bg-cobalt !text-white">내 전공</span>}
        {job.fields.slice(0, 2).map((f) => <span key={f} className="tag">{label(f)}</span>)}
        {job.fields.length > 2 && <span className="tag">외 {job.fields.length - 2}개</span>}
      </span>
      <span className="mt-auto pt-4 text-sm text-soft">
        {job.regions.slice(0, 3).join(", ")}{job.regions.length > 3 && ` 외 ${job.regions.length - 3}곳`} · {job.hireTypes.join(", ")}{job.headcount ? ` · ${job.headcount}명` : ""}
      </span>
    </Link>
    </ViewTransition>
    </div>
  );
}

export function LiveJobs() {
  const { data, failed } = useJobs();
  if (failed) return <p className="mt-8">공고를 불러오지 못했어요.</p>;
  if (!data) return <p className="mt-8" role="status">공고를 불러오는 중이에요…</p>;
  const jobs = data.jobs.filter((j) => (daysLeft(j.end) ?? -1) >= 0).sort(byDeadline).slice(0, 3);
  return (
    <>
      {data.notice && <p className="mt-5 text-soft">{data.notice}</p>}
      <div className="mt-8 grid gap-4 md:grid-cols-3">{jobs.map((j, i) => <JobCard key={j.id} job={j} order={i} />)}</div>
    </>
  );
}

// 2026년 통합으로 '전남광주' 같은 이름이 올 수 있어 포함 여부로 비교한다.
const inRegion = (job: Job, region: string) => job.regions.some((r) => r.includes(region) || r === "전국");

export function JobsBoard() {
  const { profile } = useAuth();
  const { data, failed, retry } = useJobs();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [region, setRegion] = useState("");
  const [type, setType] = useState("");
  const [shown, setShown] = useState(24);
  const major = picked ?? profile?.major ?? "";

  const jobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.jobs ?? [])
      .filter((j) => (daysLeft(j.end) ?? 0) >= 0)
      .filter((j) => !q || `${j.title} ${j.org}`.toLowerCase().includes(q))
      .filter((j) => !major || matchesMajor(j.fields, major))
      .filter((j) => !region || inRegion(j, region))
      .filter((j) => !type || j.hireTypes.some((h) => (type === "정규직" ? h === "정규직" : h.includes(type))))
      .sort(byDeadline);
  }, [data, query, major, region, type]);

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-14 lg:px-6 lg:pt-20">
      <h1 className="rise display text-balance text-[clamp(2.2rem,5.2vw,4.2rem)]">고졸로 지원할 수 있는 공공기관 공고</h1>
      <div className="card rise mt-8 grid grid-cols-3 gap-3 p-4 sm:p-5 lg:grid-cols-[2fr_1fr_1fr_1fr]" style={{ "--i": 2 } as React.CSSProperties}>
        <label className="col-span-3 lg:col-span-1"><span className="mb-1 block text-sm font-semibold">검색</span><input className="field" type="search" placeholder="기관명이나 공고 제목" value={query} onChange={(e) => { setQuery(e.target.value); setShown(24); }} /></label>
        <Select name="전공" value={major} onChange={(v) => { setPicked(v); setShown(24); }} options={MAJOR_NAMES} />
        <Select name="지역" value={region} onChange={(v) => { setRegion(v); setShown(24); }} options={REGIONS} />
        <Select name="고용 형태" value={type} onChange={(v) => { setType(v); setShown(24); }} options={["정규직", "무기계약직", "비정규직", "인턴"]} />
      </div>
      {data?.notice && <p className="mt-5 rounded-lg bg-[#fff1d6] px-4 py-3 text-part">{data.notice}</p>}
      {failed ? (
        <div className="card mt-6 p-10 text-center"><p>공고를 불러오지 못했어요.</p><button className="btn btn-sm mt-4" onClick={retry}>다시 불러오기</button></div>
      ) : !data ? (
        <p className="py-20 text-center text-soft" role="status">공고를 불러오는 중이에요…</p>
      ) : (
        <>
          <p className="mt-6 text-soft" aria-live="polite">{jobs.length.toLocaleString()}건, 마감이 가까운 순</p>
          {jobs.length === 0 && <div className="card mt-4 p-10 text-center">조건에 맞는 공고가 없어요. 지역이나 고용 형태를 ‘전체’로 바꿔 보세요.</div>}
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.slice(0, shown).map((j, i) => <JobCard key={j.id} job={j} order={i % 24} match={!!profile && matchesMajor(j.fields, profile.major)} />)}
          </div>
          {jobs.length > shown && <div className="mt-8 text-center"><button className="btn btn-line" onClick={() => setShown(shown + 24)}>공고 더 보기</button></div>}
        </>
      )}
    </div>
  );
}
function Select({ name, value, onChange, options }: { name: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <label><span className="mb-1 block text-sm font-semibold">{name}</span>
      <select className="field" value={value} onChange={(e) => onChange(e.target.value)}><option value="">전체</option>{options.map((o) => <option key={o}>{o}</option>)}</select>
    </label>
  );
}
