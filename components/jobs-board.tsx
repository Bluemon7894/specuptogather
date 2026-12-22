"use client";
import Link from "next/link";
import { ViewTransition, useEffect, useMemo, useState } from "react";
import { useAuth } from "./auth";
import { dueText } from "@/lib/due";
import { PageHead } from "./type";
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

// 목록의 큰 글자 칸에 들어가도록 줄인 말
const SHORT: Record<string, string> = { "오늘 마감": "오늘", "마감일 확인": "미정" };

function JobRows({ jobs, major }: { jobs: Job[]; major?: string }) {
  return (
    <ul className="rows mt-10">
      {jobs.map((j, i) => (
        <li key={j.id} className="rise" style={{ "--i": Math.min(i % 24, 9) + 3 } as React.CSSProperties}>
          <Link href={`/jobs/${j.id}`} className="row grid gap-x-10 gap-y-2 py-6 lg:grid-cols-[12rem_1fr_17rem] lg:items-center lg:py-7">
            <span className="day whitespace-nowrap font-letter text-[3.2rem] leading-none tracking-[-0.06em] lg:text-[4.8rem]">{[...(SHORT[dueText(j.end)] ?? dueText(j.end))].map((c, n) => <span key={n} style={{ "--n": n } as React.CSSProperties}>{c}</span>)}</span>
            <span className="min-w-0">
              <ViewTransition name={`job-${j.id}`} share="title" default="none"><span className="serif line-clamp-3 text-[1.55rem] leading-snug lg:text-[2.3rem] lg:leading-[1.22]">{j.title}</span></ViewTransition>
              <span className="mt-1.5 block text-soft">{j.org}{major && matchesMajor(j.fields, major) && <span className="font-semibold text-lamp"> · 내 전공</span>}</span>
            </span>
            <span className="text-[15px] text-soft lg:text-right">
              {j.regions.slice(0, 3).join(", ")}{j.regions.length > 3 && ` 외 ${j.regions.length - 3}곳`} · {j.hireTypes.join(", ")}{j.headcount ? ` · ${j.headcount}명` : ""}
              <span className="hidden lg:block">{j.fields.slice(0, 2).map(label).join(", ")}{j.fields.length > 2 && ` 외 ${j.fields.length - 2}개`}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function LiveJobs() {
  const { data, failed } = useJobs();
  if (failed) return <p className="mt-8">공고를 불러오지 못했어요.</p>;
  if (!data) return <p className="mt-8" role="status">공고를 불러오는 중이에요…</p>;
  const jobs = data.jobs.filter((j) => (daysLeft(j.end) ?? -1) >= 0).sort(byDeadline).slice(0, 5);
  return (
    <>
      {data.notice && <p className="mt-5 text-soft">{data.notice}</p>}
      <JobRows jobs={jobs} />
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
    <div className="wrap clip relative z-0 pb-36 pt-24 lg:pt-32">
      <PageHead word="JOBS" title="고졸로 지원하는 공공기관 공고" />
      <div className="rise mt-12 grid grid-cols-3 gap-x-6 gap-y-6 lg:mt-20 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:gap-x-12" style={{ "--i": 6 } as React.CSSProperties}>
        <label className="col-span-3 lg:col-span-1"><span className="label">검색</span><input className="field" type="search" placeholder="기관명이나 공고 제목" value={query} onChange={(e) => { setQuery(e.target.value); setShown(24); }} /></label>
        <Select name="전공" value={major} onChange={(v) => { setPicked(v); setShown(24); }} options={MAJOR_NAMES} />
        <Select name="지역" value={region} onChange={(v) => { setRegion(v); setShown(24); }} options={REGIONS} />
        <Select name="고용 형태" value={type} onChange={(v) => { setType(v); setShown(24); }} options={["정규직", "무기계약직", "비정규직", "인턴"]} />
      </div>
      {failed ? (
        <div className="mt-20"><p className="text-xl">공고를 불러오지 못했어요.</p><button className="btn btn-sm mt-5" onClick={retry}>다시 불러오기</button></div>
      ) : !data ? (
        <p className="mt-20 text-soft" role="status">공고를 불러오는 중이에요…</p>
      ) : (
        <>
          <p className="rise mt-14 text-soft" style={{ "--i": 8 } as React.CSSProperties}><span aria-live="polite">{jobs.length.toLocaleString()}건, 마감이 가까운 순</span>{data.notice && <span className="text-part"> · {data.notice}</span>}</p>
          {jobs.length === 0 ? <p className="mt-10 text-xl">조건에 맞는 공고가 없어요. 지역이나 고용 형태를 ‘전체’로 바꿔 보세요.</p> : <JobRows jobs={jobs.slice(0, shown)} major={profile?.major} />}
          {jobs.length > shown && <button className="btn btn-line mt-12" onClick={() => setShown(shown + 24)}>공고 더 보기</button>}
        </>
      )}
    </div>
  );
}
function Select({ name, value, onChange, options }: { name: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <label className="min-w-0"><span className="label">{name}</span>
      <select className="field" value={value} onChange={(e) => onChange(e.target.value)}><option value="">전체</option>{options.map((o) => <option key={o}>{o}</option>)}</select>
    </label>
  );
}
