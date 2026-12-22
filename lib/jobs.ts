import "server-only";
import { unstable_cache } from "next/cache";
import type { Job, JobDetail, JobsResponse } from "./types";
import { sampleJobs } from "./sample-jobs";
import { daysLeft, todayStamp } from "./catalog";

const BASE = "https://apis.data.go.kr/1051000/recruitment";
const PAGE_SIZE = 100;
const MAX_PAGES = 10;

type Row = Record<string, unknown>;

function serviceKey() {
  const raw = (process.env.DATA_GO_KR_API_KEY ?? "").trim();
  // 포털은 인코딩된 키와 디코딩된 키를 둘 다 주므로 어느 쪽을 넣어도 동작하게 한다.
  try {
    return raw.includes("%") ? decodeURIComponent(raw) : raw;
  } catch {
    return raw;
  }
}

async function call(path: string, params: Record<string, string>) {
  const query = new URLSearchParams({ serviceKey: serviceKey(), resultType: "json", ...params });
  const res = await fetch(`${BASE}/${path}?${query}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  const body = await res.text();
  let data: Row;
  try {
    data = JSON.parse(body);
  } catch {
    throw new Error(`채용 API 응답 해석 실패 (HTTP ${res.status})`);
  }
  if (!res.ok || Number(data.resultCode) !== 200) {
    const header = (data.OpenAPI_ServiceResponse as Row | undefined)?.cmmMsgHeader as Row | undefined;
    throw new Error(`채용 API 오류: ${header?.errMsg ?? data.resultMsg ?? res.status}`);
  }
  return data;
}

const str = (v: unknown) => (v == null ? "" : String(v).replace(/\r\n?/g, "\n").trim());
const list = (v: unknown) => str(v).split(",").map((s) => s.trim()).filter(Boolean);

function toJob(r: Row): Job {
  return {
    id: str(r.recrutPblntSn),
    title: str(r.recrutPbancTtl),
    org: str(r.instNm),
    fields: list(r.ncsCdNmLst),
    hireTypes: list(r.hireTypeNmLst),
    regions: list(r.workRgnNmLst),
    education: list(r.acbgCondNmLst),
    career: str(r.recrutSeNm),
    headcount: Number(r.recrutNope) || null,
    start: str(r.pbancBgngYmd),
    end: str(r.pbancEndYmd),
  };
}

const fetchPage = unstable_cache(
  async (page: number) => {
    const data = await call("list", {
      ongoingYn: "Y",
      numOfRows: String(PAGE_SIZE),
      pageNo: String(page),
    });
    const rows = Array.isArray(data.result) ? (data.result as Row[]) : [];
    return { total: Number(data.totalCount) || rows.length, jobs: rows.map(toJob) };
  },
  ["recruit-list-v1"],
  { revalidate: 600 },
);

const fetchDetail = unstable_cache(
  async (id: string): Promise<JobDetail | null> => {
    const data = await call("detail", { sn: id });
    const row = (Array.isArray(data.result) ? data.result[0] : data.result) as Row | undefined;
    if (!row || !str(row.recrutPblntSn)) return null;
    return {
      ...toJob(row),
      qualification: str(row.aplyQlfcCn),
      preference: [str(row.prefCondCn), str(row.prefCn)].filter(Boolean).join("\n\n"),
      process: str(row.scrnprcdrMthdExpln),
      url: `https://job.alio.go.kr/recruitview.do?idx=${encodeURIComponent(id)}`,
    };
  },
  ["recruit-detail-v1"],
  { revalidate: 600 },
);

// 고등학교 졸업(예정)자가 신입으로 지원할 수 있는 공고만 남긴다.
const openToHighSchool = (j: Job) =>
  j.career !== "경력" && (j.education.length === 0 || j.education.some((e) => /무관|고졸|중졸/.test(e)));

const samples = (notice: string): JobsResponse => {
  const jobs = sampleJobs();
  return {
    source: "sample",
    notice,
    total: jobs.length,
    jobs: jobs.map(({ qualification, preference, process, url, ...job }) => job),
  };
};

export async function getJobs(): Promise<JobsResponse> {
  if (!serviceKey()) {
    return samples("채용 API 키가 아직 없어 가상의 예시 공고를 보여드리고 있어요.");
  }
  try {
    const first = await fetchPage(1);
    const pages = Math.min(MAX_PAGES, Math.ceil(first.total / PAGE_SIZE));
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, pages - 1) }, (_, i) => fetchPage(i + 2)),
    );
    const unique = new Map<string, Job>();
    for (const job of [first, ...rest].flatMap((p) => p.jobs)) if (job.id) unique.set(job.id, job);
    const today = todayStamp();
    const jobs = [...unique.values()].filter((j) => openToHighSchool(j) && (daysLeft(j.end, today) ?? 0) >= 0);
    const result: JobsResponse = { source: "live", total: jobs.length, jobs };
    if (first.total > MAX_PAGES * PAGE_SIZE) result.notice = "채용 공고가 많아 일부 공고만 불러왔어요.";
    return result;
  } catch (e) {
    console.error("getJobs", e instanceof Error ? e.message : e);
    return samples("채용 API에 연결하지 못해 가상의 예시 공고를 보여드리고 있어요.");
  }
}

export async function getJob(id: string): Promise<JobDetail | null> {
  if (id.startsWith("sample-")) return sampleJobs().find((j) => j.id === id) ?? null;
  if (!/^\d{1,12}$/.test(id) || !serviceKey()) return null;
  return fetchDetail(id);
}
