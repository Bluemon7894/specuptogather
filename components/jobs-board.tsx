"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ViewTransition, useEffect, useMemo, useState } from "react";
import { useAuth } from "./auth";
import { dueText } from "@/lib/due";
import { Picker } from "./picker";
import { MAJOR_NAMES, REGIONS, daysLeft, label, matchesMajor, todayStamp } from "@/lib/catalog";
import { HIRE_TYPES, PAGE_SIZE, readFilters, searchJobs, updateFilters, type Filters } from "@/lib/job-search";
import type { Job, JobsResponse } from "@/lib/types";

type Cache = { promise: Promise<JobsResponse>; expires: number };
let memory: Cache | null = null;

async function fetchJobs(): Promise<JobsResponse> {
  const response = await fetch("/api/jobs", { cache: "no-store" });
  if (!response.ok) throw new Error();
  return response.json();
}

function loadJobs(refresh = false) {
  if (memory && (memory.expires === Infinity || (!refresh && memory.expires > Date.now()))) return memory;
  const entry: Cache = {
    expires: Infinity,
    promise: fetchJobs().then((data) => {
      // 한국 자정이 지나면 마감일과 표시할 공고를 다시 계산한다.
      const midnight = todayStamp() + 15 * 3_600_000;
      entry.expires = Math.min(midnight, Date.now() + (data.source === "sample" ? 60_000 : 300_000));
      return data;
    }).catch((error) => {
      if (memory === entry) memory = null;
      throw error;
    }),
  };
  memory = entry;
  return entry;
}

export function useJobs() {
  const [data, setData] = useState<JobsResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    let pending = false;
    let timer: ReturnType<typeof setTimeout>;
    const resume = () => {
      if (!document.hidden) sync();
    };
    async function sync(force = false) {
      if (!alive || pending) return;
      pending = true;
      clearTimeout(timer);
      const entry = loadJobs(force);
      try {
        const jobs = await entry.promise;
        if (!alive) return;
        setData(jobs);
        setFailed(false);
        timer = setTimeout(resume, Math.max(0, entry.expires - Date.now()));
      } catch {
        if (alive) setFailed(true);
      } finally {
        pending = false;
      }
    }
    sync(attempt > 0);
    document.addEventListener("visibilitychange", resume);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [attempt]);
  return { data, failed, retry: () => { setFailed(false); setData(null); setAttempt((n) => n + 1); } };
}
const byDeadline = (a: Job, b: Job) => (a.end || "9").localeCompare(b.end || "9");

// 목록의 큰 글자 칸에 들어가도록 줄인 말
const SHORT: Record<string, string> = { "마감일 확인": "미정" };

function JobRows({ jobs, major }: { jobs: Job[]; major?: string }) {
  return (
    <ul className="rows mt-10">
      {jobs.map((j, i) => (
        <li key={j.id} className="rise" style={{ "--i": Math.min(i % PAGE_SIZE, 9) + 3 } as React.CSSProperties}>
          <Link href={`/jobs/${j.id}`} className="row grid gap-x-10 gap-y-2 py-6 lg:grid-cols-[12rem_1fr_17rem] lg:items-center lg:py-7">
            <span className="day whitespace-nowrap font-letter text-[3.2rem] leading-none tracking-[-0.06em] lg:text-[4.8rem]">{[...(SHORT[dueText(j.end)] ?? dueText(j.end))].map((c, n) => <span key={n} style={{ "--n": n } as React.CSSProperties}>{c}</span>)}</span>
            <span className="min-w-0">
              <ViewTransition name={`job-${j.id}`} share="title" default="none"><span className="serif line-clamp-3 text-[1.55rem] leading-snug lg:text-[2.3rem] lg:leading-[1.22]">{j.title}</span></ViewTransition>
              <span className="mt-1.5 block text-soft">{j.org}{major && matchesMajor(j.fields, major) && <span className="font-semibold text-lamp"> · 전공 일치</span>}</span>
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

// 오늘부터 나흘 뒤까지 마감하는 공고를 날짜마다 섞어 뽑는다. 들어올 때마다 다른 공고가 보인다.
function pickSoon(all: Job[]) {
  const days: Job[][] = [[], [], [], [], []];
  for (const j of all) days[daysLeft(j.end) ?? 99]?.push(j);
  const mixed = days.map((d) => d.map((j) => [Math.random(), j] as const).sort((a, b) => a[0] - b[0]).map(([, j]) => j));
  const picked: Job[] = [];
  for (let round = 0; picked.length < 6 && round < 6; round++) for (const d of mixed) if (d[round] && picked.length < 6) picked.push(d[round]);
  if (picked.length < 6) picked.push(...all.filter((j) => (daysLeft(j.end) ?? 0) > 4).sort(byDeadline).slice(0, 6 - picked.length));
  return picked.sort(byDeadline);
}

export function LiveJobs() {
  const { data, failed, retry } = useJobs();
  const jobs = useMemo(() => pickSoon(data?.jobs ?? []), [data]);
  if (failed) return <div className="mt-8"><p>공고를 불러오지 못했어요.</p><button className="btn btn-line btn-sm mt-4" onClick={retry}>다시 불러오기</button></div>;
  if (!data) return <p className="mt-8" role="status">공고를 불러오는 중이에요…</p>;
  return (
    <>
      {data.notice && <p className="mt-5 text-soft">{data.notice}</p>}
      {jobs.length ? <JobRows jobs={jobs} /> : <p className="mt-8 text-soft">가까운 마감일이 있는 공고가 없어요.</p>}
    </>
  );
}

export function JobsBoard() {
  const { profile } = useAuth();
  const { data, failed, retry } = useJobs();
  const params = useSearchParams();
  const filter = useMemo(() => readFilters(params, profile), [params, profile]);
  const { jobs, wider } = useMemo(() => searchJobs(data?.jobs ?? [], filter), [data, filter]);
  const shown = filter.page * PAGE_SIZE;

  // 주소 갱신은 React 전환으로 처리되므로 한글을 조합하는 동안 입력값은 즉시 반영한다.
  const [query, setQuery] = useState(filter.q);
  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
  }, [filter.q]);

  function set(change: Partial<Filters>) {
    const url = new URL(window.location.href);
    updateFilters(url.searchParams, change);
    if (change.q !== undefined) setQuery(change.q);
    window.history.replaceState(null, "", url);
  }

  function more() {
    const url = new URL(window.location.href);
    url.searchParams.set("page", String(filter.page + 1));
    window.history.replaceState(null, "", url);
  }

  return (
    <>
      <div className="rise relative z-20 mt-12 grid grid-cols-3 gap-x-6 gap-y-6 lg:mt-20 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:gap-x-12" style={{ "--i": 6 } as React.CSSProperties}>
        <label className="col-span-3 lg:col-span-1"><span className="label">검색</span><input className="field" type="search" placeholder="기관명, 직무, 지역 등" value={query} onChange={(e) => set({ q: e.target.value })} /></label>
        <Picker name="전공" multi all="전체" value={filter.majors} onChange={(v) => set({ majors: v })} options={MAJOR_NAMES} />
        <Picker name="지역" multi all="전체" value={filter.regions} onChange={(v) => set({ regions: v })} options={REGIONS} />
        <Picker name="고용 형태" all="전체" value={filter.type ? [filter.type] : []} onChange={(v) => set({ type: v[0] ?? "" })} options={HIRE_TYPES} />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <label className="flex items-center gap-2">정렬
          <select className="min-h-11 rounded-lg border border-line bg-transparent px-3" value={filter.sort} onChange={(e) => set({ sort: e.target.value })}>
            <option value="deadline">마감 임박순</option>
            <option value="recent">최근 접수순</option>
            <option value="headcount">채용 인원순</option>
          </select>
        </label>
        <button className="min-h-11 underline underline-offset-4" onClick={() => set({ q: "", majors: [], regions: [], type: "", sort: "deadline" })}>조건 초기화</button>
        {data && <button className="ml-auto min-h-11 underline underline-offset-4" onClick={retry}>공고 새로고침</button>}
      </div>
      {failed ? (
        <div className="mt-20"><p className="text-xl">공고를 불러오지 못했어요.</p><button className="btn btn-sm mt-5" onClick={retry}>다시 불러오기</button></div>
      ) : !data ? (
        <p className="mt-20 text-soft" role="status">공고를 불러오는 중이에요…</p>
      ) : (
        <>
          <div className="rise mt-14 grid gap-x-16 gap-y-10 lg:mt-20 lg:grid-cols-[auto_1fr] lg:items-end" style={{ "--i": 8 } as React.CSSProperties}>
            <div>
              <p aria-live="polite" className="flex items-end gap-3"><span className="display text-[6.5rem] !leading-[.85] tabular-nums text-lamp lg:text-[10rem]">{jobs.length.toLocaleString()}</span><span className="text-xl font-semibold lg:text-2xl">건</span></p>
              <p className="mt-4 text-soft">{data.notice ? <span className="text-part">{data.notice}</span> : `전체 공고 ${data.total.toLocaleString()}건`}</p>
            </div>
            {wider.length > 0 && (
              <div className="lg:max-w-[46rem] lg:justify-self-end">
                <h2 className="text-lg font-semibold">조건을 하나만 넓히면</h2>
                <ul className="mt-3 grid grid-cols-[auto_1fr_auto] gap-x-5 border-t-[1.5px] border-ink lg:gap-x-8">
                  {wider.map((w) => (
                    <li key={w.name} className="col-span-full grid grid-cols-subgrid border-b border-line">
                      <button className="wider col-span-full grid grid-cols-subgrid items-baseline py-2.5 text-left" onClick={() => set(w.change)}>
                        <span className="display whitespace-nowrap text-4xl tabular-nums text-lamp lg:text-5xl">+{w.plus}</span>
                        <span className="text-lg font-semibold lg:text-xl xl:min-w-64">{w.name}</span>
                        <span className="whitespace-nowrap text-soft">넓혀 보기</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {jobs.length === 0 ? <p className="mt-14 text-xl">조건에 맞는 공고가 없어요. {wider.length ? "위에서 조건을 하나 넓혀 보세요." : "검색어나 조건을 바꿔 보세요."}</p> : <JobRows jobs={jobs.slice(0, shown)} major={profile?.major} />}
          {jobs.length > shown && <button className="btn btn-line mt-12" onClick={more}>공고 더 보기</button>}
        </>
      )}
    </>
  );
}
