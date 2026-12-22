// AI가 점수를 후하게 주거나 거꾸로 박하게 매겨도, 정해 둔 기준대로 나오는지 확인한다. 실행: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { choose, held, jobCertificates, judge } from "../lib/judge.ts";
import { certificateFields, findCertificates } from "../lib/catalog.ts";
import { ProfileSchema, scrub } from "../lib/types.ts";
import { orgPhoto } from "../lib/org-photos.ts";
import { existsSync, readdirSync } from "node:fs";

const RECORD = { subjects: "", activities: "", career: "", opinion: "" };
const student = (o = {}) => ({ schoolType: "", major: "전기·전자", grade: "", regions: [], certificates: [], skills: [], experiences: [], strengths: "", awards: [], record: RECORD, ...o });
const post = (o = {}) => ({ fields: ["전기.전자"], qualification: "", preference: "", ...o });
const practice = [{ title: "현장실습", period: "", description: "" }];
const must = (...list) => list.map((status) => ({ name: "조건", kind: "필수", status, reason: "" }));
// AI가 늘 98점을 주고 모든 것이 관련 있다고 우기는 상황
const generous = (o = {}) => ({ score: 98, summary: "", requirements: must("충족"), strengths: [], actions: [], relatedCertificates: ["전기기능사"], relatedExperiences: ["현장실습"], recordQuote: "", certificateAsked: true, ...o });
const score = (ai, who, where = post()) => judge(generous(ai), student(who), where).score;

test("자격증도 경험도 없으면 20점을 넘지 못한다", () => assert.equal(score({}, {}), 20));
test("자격증을 보는 공고에 자격증이 없으면 40점을 넘지 못한다", () => {
  assert.equal(score({}, { experiences: practice }), 40);
  assert.equal(score({ certificateAsked: false }, { experiences: practice }), 60);
  assert.equal(score({ certificateAsked: false }, { experiences: practice }, post({ preference: "전기기능사 소지자 우대" })), 40, "AI가 놓쳐도 공고 원문으로 판단한다");
});
test("다른 분야 자격증은 AI가 관련 있다고 해도 점수에 들어가지 않는다", () => {
  for (const c of ["제빵기능사", "한식조리기능사", "컴퓨터활용능력 2급", "한국사능력검정시험 1급", "1종 보통 운전면허", "미용사(네일)", "토익 900"])
    assert.equal(score({ relatedCertificates: [c] }, { certificates: [c], experiences: practice }), 40, c);
  assert.equal(score({}, { certificates: ["제빵기능사"], experiences: practice }), 40, "AI가 없는 자격증을 지어낸 경우");
});
test("같은 분야 자격증은 인정한다", () => {
  for (const c of ["전기기능사", "전자캐드기능사", "승강기기능사", "산업안전산업기사", "전기공사산업기사"])
    assert.equal(score({ relatedCertificates: [c], score: 88 }, { certificates: [c], experiences: practice }), 88, c);
  assert.equal(held(["컴퓨터활용능력 2급"], student({ certificates: ["컴퓨터활용능력 2급"] }), ["경영.회계.사무"]).length, 1, "사무직에서는 컴활도 직무 자격증이다");
});
test("필수 조건을 못 채우면 점수를 낮춘다", () => {
  const who = { certificates: ["전기기능사"], experiences: practice };
  assert.equal(score({ requirements: must("부족", "충족") }, who), 35);
  assert.equal(score({ requirements: must("부족", "부족") }, who), 20);
  assert.equal(score({ requirements: must("확인 필요", "확인 필요") }, who), 70);
  assert.equal(score({ score: 30 }, who), 30, "AI가 낮게 준 점수는 올리지 않는다");
});

test("직무와 이어지는 상만 경험으로 친다", () => {
  const certificates = ["전기기능사"], award = (title) => ({ certificates, awards: [{ title, date: "", description: "" }] });
  assert.equal(score({ relatedExperiences: ["기능경진대회 전기 부문 은상"], score: 88 }, award("기능경진대회 전기 부문 은상")), 88);
  for (const t of ["1학년 개근상", "모범상", "봉사상"]) assert.equal(score({ relatedExperiences: [t] }, award(t)), 55, t);
  assert.equal(score({ relatedExperiences: ["받은 적 없는 대상"] }, award("1학년 개근상")), 55, "AI가 없는 상을 지어낸 경우");
});
test("생기부는 실제로 적힌 문장만 근거가 되고, 자격증이나 실습을 대신하지 못한다", () => {
  const record = { ...RECORD, subjects: "시퀀스 제어 실습에서 자기 유지 회로를 스스로 설계하고 접점 불량을 찾아 교체함." }, recordQuote = "자기 유지 회로를 스스로 설계하고";
  const none = { relatedCertificates: [], relatedExperiences: [] };
  assert.equal(score({ ...none, recordQuote }, { record }), 30);
  assert.equal(score({ relatedExperiences: [], recordQuote }, { record, certificates: ["전기기능사"] }), 65);
  assert.equal(score({ relatedExperiences: [], recordQuote: "전국 대회에서 우승함을 이끌어 냄" }, { record, certificates: ["전기기능사"] }), 55, "생기부에 없는 문장");
  assert.equal(score({ relatedExperiences: [], recordQuote: "실습" }, { record, certificates: ["전기기능사"] }), 55, "너무 짧은 인용");
  assert.ok(!("recordQuote" in judge(generous(), student(), post())));
});
test("수상과 생기부 칸이 없던 때 저장한 스펙도 열리고, 붙여 넣은 번호는 지워진다", () => {
  const { awards, record, ...old } = student();
  assert.deepEqual(ProfileSchema.parse(old).record, RECORD);
  const text = "주민 080101-3123456 전화 010-1234-5678 메일 a.b@school.kr 전류 12.5A, 2026-05-14 측정";
  assert.equal(scrub(text), "주민 (번호 지움) 전화 (번호 지움) 메일 (이메일 지움) 전류 12.5A, 2026-05-14 측정");
  assert.ok(!ProfileSchema.parse(student({ record: { ...RECORD, career: text } })).record.career.includes("3123456"));
});

const jobs = [["k", "정규직"], ["i", "청년인턴(체험형)"], ["c", "비정규직"]].map(([jobId, h]) => ({ ...post(), jobId, hireTypes: [h] }));
const rated = (jobId, o = {}) => ({ jobId, related: true, must: "충족", certificate: "전기기능사", certificateAsked: true, experience: "현장실습", reason: "", gap: "", check: "", ...o });
const all = (o) => ["k", "i", "c"].map((id) => rated(id, o)), ids = (list) => list.map((p) => p.jobId).join();
const E = student({ certificates: ["전기기능사"], experiences: practice });

test("자격증이 없으면 자격증을 보는 공고를 추천하지 않는다", () => {
  const who = student({ experiences: practice });
  assert.equal(choose(all(), jobs, who).length, 0);
  assert.equal(ids(choose(all({ certificateAsked: false }), jobs, who)), "i,c", "자격증을 안 보는 인턴과 계약직만 남는다");
  assert.equal(choose(all({ certificateAsked: false }), jobs, student()).length, 0);
  assert.equal(choose(all({ certificate: "제빵기능사" }), jobs, student({ certificates: ["제빵기능사"], experiences: practice })).length, 0);
});
test("없는 공고, 겹친 공고, 조건이 부족한 공고는 빠진다", () => {
  assert.equal(ids(choose([rated("k"), rated("k"), rated("ghost"), rated("i", { must: "부족" }), rated("c", { must: "확인 필요" })], jobs, E)), "k,c");
  assert.equal(ids(choose([rated("c"), rated("i"), rated("k")], jobs, E)), "k,i,c", "순서는 AI가 답한 순서를 따르지 않는다");
});

const one = (qualification, o = {}) => [{ ...post(), jobId: "q", hireTypes: ["무기계약직"], qualification, ...o }];
const OPEN = "□ 연령, 성별, 학력 제한 없음(단, 공사 정년(만 60세)에 도달하는 자 제외) □ 남자의 경우 병역필 또는 면제자(병역특례 근무중인 자 제외) □ 채용예정일부터 현업 전일 근무가 가능한 자";
const harsh = rated("q", { related: false, must: "부족", gap: "필수 조건이 없어 지원할 수 없어요." });
test("AI가 박하게 매겨도 원문에 근거가 없으면 공고를 빼지 않는다", () => {
  const [p] = choose([harsh], one(OPEN, { fields: ["기계", "전기.전자"] }), E);
  assert.equal(p.fit, "도전해 볼 만해요");
  assert.ok(p.check.startsWith("병역"), "병역 조건은 반드시 알려 준다");
  assert.ok(!/지원할 수 없/.test(p.gap));
});
test("면허, 교육, 경력을 요구하는 공고는 AI 말대로 뺀다", () => {
  for (const q of ["자동차 운전면허증 소지자(1종 보통 이상)", "건설업 기초 안전보건교육 이수자", "전기산업기사 취득 후 4년 이상 실무경력 보유자", ""])
    assert.equal(choose([rated("q", { must: "부족" })], one(q), E).length, 0, q || "원문을 못 읽은 공고");
});
test("여러 분야를 뽑는 공고에서 관련 없는 일은 뺀다", () => assert.equal(choose([rated("q", { related: false })], one(OPEN, { fields: ["기계", "전기.전자", "건설", "농림어업"] }), E).length, 0));

test("자격증 검색", () => {
  assert.equal(findCertificates("전자캐드", [])[0], "전자캐드기능사");
  assert.equal(findCertificates("전기", [])[0], "전기기능사");
  assert.ok(findCertificates("컴활", [])[0].startsWith("컴퓨터활용능력"));
  assert.equal(certificateFields("처음 보는 자격"), undefined);
  assert.equal(jobCertificates(student({ certificates: ["제빵기능사"] })).length, 0);
});

test("기관 사진은 이름이 똑같은 기관에만 나온다", () => {
  assert.equal(orgPhoto({ org: "한국수자원공사" }).file, "kwater");
  assert.equal(orgPhoto({ org: "(주)강원랜드" }).file, "kangwonland");
  assert.equal(orgPhoto({ org: "학교법인한국폴리텍" }).file, "kopo");
  for (const org of ["한전KDN", "서울대학교병원", "경북대학교치과병원", ""]) assert.equal(orgPhoto({ org }), undefined, org);
  for (const file of readdirSync("public/orgs").map((f) => f.replace(/(-s)?\.webp$/, ""))) assert.ok(existsSync(`public/orgs/${file}.webp`) && existsSync(`public/orgs/${file}-s.webp`), file);
});

test("우대 자격증을 AI가 필수라고 해도 점수를 깎지 않는다", () => {
  const who = { certificates: ["전자캐드기능사"], experiences: practice };
  const crane = [{ name: "천장크레인운전기능사", kind: "필수", status: "부족", reason: "" }];
  const run = (qualification, preference) => judge(generous({ relatedCertificates: ["전자캐드기능사"], score: 72, requirements: crane }), student(who), post({ qualification, preference }));
  const real = run("결격사유가 없는 자, 채용예정일부터 근무가 가능한 자", "천장크레인운전기능사 자격 보유자 5% 가산");
  assert.equal(real.requirements[0].kind, "우대"); assert.equal(real.score, 72);
  assert.equal(run("1종 보통 운전면허 소지자", "천장크레인운전기능사 우대").score, 72, "다른 자격이 필수인 공고");
  assert.equal(run("천장크레인운전기능사 소지자", "").score, 35, "정말 필수이면 그대로 깎는다");
  assert.equal(run("관련 분야 기능사 이상 소지자", "").score, 35, "이름 없이 요구해도 그대로 깎는다");
  assert.equal(run("", "").score, 35, "원문이 없으면 AI의 판단을 바꾸지 않는다");
});

test("추천과 비교가 같은 자격증을 인정한다", () => {
  const cad = { certificates: ["전자캐드기능사"], experiences: practice };
  assert.equal(score({ relatedCertificates: [], score: 72 }, cad), 72, "AI가 이번에 빠뜨려도 분야가 맞으면 인정한다");
  assert.equal(score({ relatedCertificates: [], score: 72 }, { ...cad, certificates: ["제빵기능사"] }), 40, "분야가 다르면 그대로 인정하지 않는다");
  assert.equal(score({ relatedCertificates: [], score: 72 }, cad, post({ fields: ["전기.전자", "건설", "기계"] })), 40, "여러 분야를 한꺼번에 뽑는 공고는 AI가 관련 있다고 한 것만 본다");
});
