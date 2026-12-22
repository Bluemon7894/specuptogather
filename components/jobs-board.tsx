"use client";
import Link from "next/link";
import { ViewTransition, useEffect, useMemo, useState } from "react";
import { useAuth } from "./auth";
import { dueText } from "@/lib/due";
import { Picker } from "./picker";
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
export function useJobs() {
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
const SHORT: Record<string, string> = { "마감일 확인": "미정" };

function JobRows({ jobs, major }: { jobs: Job[]; major?: string }) {
  return (
    <ul className="rows mt-10">
      {jobs.map((j, i) => (
        <li key={j.id} className="rise" style={{ "--i": Math.min(i % 24, 9) + 3 } as React.CSSProperties}>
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
  const { data, failed } = useJobs();
  const jobs = useMemo(() => pickSoon(data?.jobs ?? []), [data]);
  if (failed) return <p className="mt-8">공고를 불러오지 못했어요.</p>;
  if (!data) return <p className="mt-8" role="status">공고를 불러오는 중이에요…</p>;
  return (
    <>
      {data.notice && <p className="mt-5 text-soft">{data.notice}</p>}
      <JobRows jobs={jobs} />
    </>
  );
}

// 2026년 통합으로 '전남광주' 같은 이름이 올 수 있어 포함 여부로 비교한다.
const inRegion = (job: Job, region: string) => job.regions.some((r) => r.includes(region) || r === "전국");

type Filter = { q: string; majors: string[]; regions: string[]; type: string };
const passes = (j: Job, f: Filter) =>
  (daysLeft(j.end) ?? 0) >= 0
  && (!f.q || `${j.title} ${j.org}`.toLowerCase().includes(f.q))
  && (!f.majors.length || f.majors.some((m) => matchesMajor(j.fields, m)))
  && (!f.regions.length || f.regions.some((r) => inRegion(j, r)))
  && (!f.type || j.hireTypes.some((h) => (f.type === "정규직" ? h === "정규직" : h.includes(f.type))));

// 지금 조건에서 하나만 넓혔을 때 공고가 몇 건 늘어나는지 센다.
type Wider = { name: string; plus: number; change: Partial<Filter> };
function widen(all: Job[], f: Filter): Wider[] {
  const now = all.filter((j) => passes(j, f)).length;
  const tryOut = (name: string, change: Partial<Filter>) => ({ name, change, plus: all.filter((j) => passes(j, { ...f, ...change })).length - now });
  const best = (list: Wider[], n: number) => list.filter((w) => w.plus > 0).sort((a, b) => b.plus - a.plus).slice(0, n);
  return [
    ...(f.regions.length ? best(REGIONS.filter((r) => !f.regions.includes(r)).map((r) => tryOut(`${r}까지`, { regions: [...f.regions, r] })), 2) : []),
    ...(f.majors.length ? best(MAJOR_NAMES.filter((m) => !f.majors.includes(m)).map((m) => tryOut(`${m} 분야까지`, { majors: [...f.majors, m] })), 1) : []),
    ...(f.type ? best([tryOut("모든 고용 형태로", { type: "" })], 1) : []),
  ].sort((a, b) => b.plus - a.plus);
}

export function JobsBoard() {
  const { profile } = useAuth();
  const { data, failed, retry } = useJobs();
  const [picked, setPicked] = useState<Partial<Filter>>({});
  const [shown, setShown] = useState(24);
  // 고르기 전에는 저장한 스펙의 전공과 지역을 쓴다.
  const filter = useMemo<Filter>(() => ({ q: "", majors: profile?.major ? [profile.major] : [], regions: profile?.regions ?? [], type: "", ...picked }), [picked, profile]);
  const set = (change: Partial<Filter>) => { setPicked((p) => ({ ...p, ...change })); setShown(24); };
  const all = data?.jobs;
  const jobs = useMemo(() => (all ?? []).filter((j) => passes(j, { ...filter, q: filter.q.trim().toLowerCase() })).sort(byDeadline), [all, filter]);
  const wider = useMemo(() => widen(all ?? [], { ...filter, q: filter.q.trim().toLowerCase() }), [all, filter]);

  return (
    <div className="wrap clip relative z-0 pb-36 pt-24 lg:pt-32">
      <PageHead word="JOBS" title="지금 지원할 수 있는 공공기관 공고" />
      <div className="rise relative z-20 mt-12 grid grid-cols-3 gap-x-6 gap-y-6 lg:mt-20 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:gap-x-12" style={{ "--i": 6 } as React.CSSProperties}>
        <label className="col-span-3 lg:col-span-1"><span className="label">검색</span><input className="field" type="search" placeholder="기관명이나 공고 제목" value={filter.q} onChange={(e) => set({ q: e.target.value })} /></label>
        <Picker name="전공" multi all="전체" value={filter.majors} onChange={(v) => set({ majors: v })} options={MAJOR_NAMES} />
        <Picker name="지역" multi all="전체" value={filter.regions} onChange={(v) => set({ regions: v })} options={REGIONS} />
        <Picker name="고용 형태" all="전체" value={filter.type ? [filter.type] : []} onChange={(v) => set({ type: v[0] ?? "" })} options={["정규직", "무기계약직", "비정규직", "인턴"]} />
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
              <p className="mt-4 text-soft">마감이 가까운 순{data.notice && <span className="text-part"> · {data.notice}</span>}</p>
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
          {jobs.length > shown && <button className="btn btn-line mt-12" onClick={() => setShown(shown + 24)}>공고 더 보기</button>}
        </>
      )}
    </div>
  );
}
