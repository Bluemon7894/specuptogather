import assert from "node:assert/strict";
import { test } from "node:test";
import { readFilters, searchJobs, updateFilters } from "../lib/job-search.ts";
import { todayStamp } from "../lib/catalog.ts";

const today = Date.UTC(2028, 1, 29);
const defaults = readFilters(new URLSearchParams(), null);
const job = (id, patch = {}) => ({
  id, title: "설비 실무자 채용", org: "ABC공단", fields: ["전기.전자"], regions: ["경기"],
  hireTypes: ["정규직"], start: "20280201", end: "20280301", headcount: 2, ...patch,
});
const search = (jobs, options) => searchJobs(jobs, { ...defaults, ...options }, today);
const ids = (jobs, options) => search(jobs, options).jobs.map((j) => j.id);

test("공고 검색은 기관, 직무, 지역, 고용 형태에 걸쳐 모든 단어가 맞아야 한다", () => {
  const list = [job("A"), job("B", { hireTypes: ["비정규직"] }), job("C", { regions: ["서울"] })];
  assert.deepEqual(ids(list, { q: "  abc  경기  전기·전자   정규직 " }), ["A"]);
  assert.deepEqual(ids(list, { q: "설비 전기.전자", type: "정규직" }), ["A", "C"]);
  assert.deepEqual(ids(list, { q: "경기 소프트웨어" }), []);
});

test("한국 자정에 지난 공고를 제외하고 잘못된 날짜와 미정 날짜는 각 정렬에서 뒤에 둔다", () => {
  const list = [
    job("지난 공고", { end: "20280228" }),
    job("잘못된 날짜", { start: "20281301", end: "20280230", headcount: null }),
    job("내일", { start: "20280229", headcount: 6 }),
    job("오늘", { end: "20280229", headcount: 6 }),
    job("미정", { start: "", end: "", headcount: 10 }),
  ];
  assert.deepEqual(ids(list), ["오늘", "내일", "잘못된 날짜", "미정"]);
  assert.deepEqual(ids(list, { sort: "recent" }), ["내일", "오늘", "잘못된 날짜", "미정"]);
  assert.deepEqual(ids(list, { sort: "headcount" }), ["미정", "오늘", "내일", "잘못된 날짜"]);
  const before = todayStamp(Date.parse("2028-02-29T23:59:59+09:00"));
  const after = todayStamp(Date.parse("2028-03-01T00:00:00+09:00"));
  assert.equal(searchJobs(list, defaults, before).jobs.length, 4);
  assert.equal(searchJobs(list, defaults, after).jobs.length, 3);
});

test("조건 하나를 넓혀서 표시한 증가분과 실제 검색 결과가 일치한다", () => {
  const list = [
    job("전국", { regions: ["전국"] }),
    job("통합 지역", { regions: ["전남광주", "광주"] }),
    job("다른 직무", { fields: ["정보통신"] }),
    job("다른 고용 형태", { hireTypes: ["청년인턴(채용형)"] }),
    job("조건 두 개 다름", { regions: ["서울"], fields: ["정보통신"] }),
    job("검색어 불일치", { title: "일반 행정", regions: ["광주"] }),
    job("마감", { end: "20270101", regions: ["광주"] }),
  ];
  const filter = { q: "설비", majors: ["전기·전자"], regions: ["경기"], type: "정규직" };
  const { jobs, wider } = search(list, filter);
  assert.deepEqual(jobs.map((j) => j.id), ["전국"]);
  assert.equal(wider.length, 4);
  for (const option of wider) {
    assert.equal(option.plus, 1);
    assert.equal(search(list, { ...filter, ...option.change }).jobs.length, jobs.length + option.plus);
  }
});

test("URL에 직접 고른 조건만 남기고 프로필 기본값과 전체 선택을 구분한다", () => {
  const profile = { major: "전기·전자", regions: ["경기"] };
  const params = new URLSearchParams("page=3&ref=home");
  updateFilters(params, { q: "전기 + 설비", sort: "recent" });
  assert.equal(params.has("page"), false);
  assert.equal(params.has("majors"), false);
  assert.equal(params.has("regions"), false);
  assert.equal(params.get("ref"), "home");
  const restored = readFilters(new URLSearchParams(params.toString()), profile);
  assert.deepEqual(restored, { ...defaults, q: "전기 + 설비", sort: "recent", majors: ["전기·전자"], regions: ["경기"] });
  updateFilters(params, { majors: [], regions: ["서울", "부산"] });
  params.append("regions", "없는 지역");
  params.append("regions", "부산");
  assert.deepEqual(readFilters(params, profile).regions, ["서울", "부산"]);
  assert.deepEqual(readFilters(params, profile).majors, []);
  updateFilters(params, { q: "", sort: "deadline", regions: [] });
  assert.deepEqual(readFilters(params, profile), defaults);
});
