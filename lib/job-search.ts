import { dateStamp, label, MAJOR_NAMES, matchesMajor, REGIONS, todayStamp } from "./catalog.ts";
import type { Job, Profile } from "./types.ts";

export const HIRE_TYPES = ["정규직", "무기계약직", "비정규직", "인턴"];
export const PAGE_SIZE = 24;

export type Filters = {
  q: string;
  majors: string[];
  regions: string[];
  type: string;
  sort: string;
};
type Wider = { name: string; plus: number; change: Partial<Filters> };

// 주소에서 빠진 전공·지역은 프로필을 따르고, 직접 '전체'를 고르면 그 선택을 유지한다.
export function readFilters(params: URLSearchParams, profile: Pick<Profile, "major" | "regions"> | null) {
  function selection(key: string, choices: string[], fallback: string[]) {
    const values = params.has(key) ? params.getAll(key) : fallback;
    return [...new Set(values.filter((v) => choices.includes(v)))];
  }
  const sort = params.get("sort");
  const type = params.get("type") ?? "";
  const page = Number(params.get("page"));
  return {
    q: params.get("q") ?? "",
    majors: selection("majors", MAJOR_NAMES, profile?.major ? [profile.major] : []),
    regions: selection("regions", REGIONS, profile?.regions ?? []),
    type: HIRE_TYPES.includes(type) ? type : "",
    sort: sort === "recent" || sort === "headcount" ? sort : "deadline",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function updateFilters(params: URLSearchParams, change: Partial<Filters>) {
  params.delete("page");
  for (const [key, value] of Object.entries(change)) {
    params.delete(key);
    if (Array.isArray(value)) {
      for (const option of value.length ? value : ["all"]) params.append(key, option);
    } else if (value && !(key === "sort" && value === "deadline")) {
      params.set(key, value);
    }
  }
}

// 통합 지역명은 일부만 일치해도 포함한다.
const inRegion = (job: Job, region: string) => job.regions.some((r) => r === "전국" || r.includes(region));
const increment = (counts: Map<string, number>, name: string) => counts.set(name, (counts.get(name) ?? 0) + 1);

export function searchJobs(all: Job[], filter: Filters, today = todayStamp()) {
  const words = label(filter.q).toLowerCase().split(/\s+/).filter(Boolean);
  const regions = new Map<string, number>();
  const majors = new Map<string, number>();
  let otherTypes = 0;
  const matches = [];

  for (const job of all) {
    const end = dateStamp(job.end);
    if (end !== null && end < today) continue;
    if (words.length) {
      const text = label([job.title, job.org, ...job.fields, ...job.regions, ...job.hireTypes].join(" ")).toLowerCase();
      if (!words.every((word) => word === "정규직" ? /(?<!비)정규직/.test(text) : text.includes(word))) continue;
    }
    const major = !filter.majors.length || filter.majors.some((m) => matchesMajor(job.fields, m));
    const region = !filter.regions.length || filter.regions.some((r) => inRegion(job, r));
    const type = !filter.type || job.hireTypes.some((h) => filter.type === "정규직" ? h === "정규직" : h.includes(filter.type));

    // 한 가지 조건만 맞지 않는 공고에 한해 그 조건을 넓히면 늘어나는 건수를 센다.
    if (major && region && type) {
      matches.push({ job, end: end ?? Infinity, start: dateStamp(job.start) ?? -Infinity });
    } else if (major && region) {
      otherTypes++;
    } else if (major && type) {
      for (const r of REGIONS) if (inRegion(job, r)) increment(regions, r);
    } else if (region && type) {
      for (const m of MAJOR_NAMES) if (matchesMajor(job.fields, m)) increment(majors, m);
    }
  }

  matches.sort((a, b) => {
    if (filter.sort === "recent" && a.start !== b.start) return b.start - a.start;
    if (filter.sort === "headcount" && a.job.headcount !== b.job.headcount) return (b.job.headcount ?? 0) - (a.job.headcount ?? 0);
    return a.end === b.end ? 0 : a.end - b.end;
  });
  const most = (counts: Map<string, number>, n: number) => [...counts].sort((a, b) => b[1] - a[1]).slice(0, n);
  const wider: Wider[] = [
    ...most(regions, 2).map(([r, plus]) => ({ name: `${r}까지`, plus, change: { regions: [...filter.regions, r] } })),
    ...most(majors, 1).map(([m, plus]) => ({ name: `${m} 분야까지`, plus, change: { majors: [...filter.majors, m] } })),
  ];
  if (otherTypes) wider.push({ name: "모든 고용 형태로", plus: otherTypes, change: { type: "" } });
  return { jobs: matches.map(({ job }) => job), wider: wider.sort((a, b) => b.plus - a.plus) };
}
