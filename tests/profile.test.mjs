import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeRecord, mergeTags, prepareProfile } from "../lib/profile.ts";
import { emptyProfile, HelpSchema, ProfileSchema } from "../lib/types.ts";

const form = { ...emptyProfile, major: "전기·전자" };
const drafts = { certificates: "", skills: "" };

test("자격증 추천을 선택하면 쉼표 뒤의 마지막 단어만 바뀐다", () => {
  const tags = mergeTags(["전기기능사"], "전기기능사, 승강기기능사, 컴활", "컴퓨터활용능력 2급");
  assert.deepEqual(tags, ["전기기능사", "승강기기능사", "컴퓨터활용능력 2급"]);
});

test("저장할 때 입력 중인 태그는 포함하고 한도가 넘으면 수정할 칸을 알린다", () => {
  const skills = Array.from({ length: 30 }, (_, i) => `기술${i}`);
  const ready = prepareProfile({ ...form, skills }, { certificates: " 전기기능사, ", skills: "기술2" });
  assert.deepEqual(ready.certificates, ["전기기능사"]);
  assert.deepEqual(ready.skills, skills);
  assert.equal(prepareProfile({ ...form, skills }, { ...drafts, skills: "초과" }).field, "skills");
  assert.equal(prepareProfile(form, { ...drafts, certificates: "가".repeat(61) }).field, "certificates");
});

test("빈 행은 빼고 기간이나 수상 설명만 있는 행은 이름을 확인한다", () => {
  const blank = { title: "", period: "", description: "" };
  assert.deepEqual(prepareProfile({ ...form, experiences: [blank] }, drafts).experiences, []);
  assert.equal(prepareProfile({ ...form, experiences: [blank, { ...blank, period: "3개월" }] }, drafts).field, "experience-1");
  const award = { title: "", date: "", description: "시제품 설계" };
  assert.equal(prepareProfile({ ...form, awards: [award] }, drafts).field, "award-0");
});

test("생기부를 합치면 작성 중인 수상 내용과 회차가 다른 상을 보존하고 한도 초과분을 알린다", () => {
  const existing = { title: "기능경진대회", date: "2025년 3월", description: "회로 설계" };
  const partial = { title: "", date: "", description: "입력 중" };
  const certificates = Array.from({ length: 30 }, (_, i) => `자격증${i}`);
  const result = mergeRecord({ ...form, awards: [existing, partial], certificates }, {
    awards: [existing, { title: existing.title, date: "2026년 3월" }],
    certificates: ["전기기능사"],
    record: form.record,
    cut: false,
  });
  assert.deepEqual(result.profile.awards, [existing, partial, { title: existing.title, date: "2026년 3월", description: "" }]);
  assert.deepEqual(result.profile.certificates, certificates);
  assert.deepEqual(result.skippedCertificates, ["전기기능사"]);
});

test("스펙 설명과 AI 도움 요청에서 연락처와 붙여 쓴 주민번호를 가린다", () => {
  const text = "연락 010-1234-5678 메일 sample@example.invalid 번호 0801013123456 전류 12.5A";
  const profile = ProfileSchema.parse({
    ...form,
    strengths: text,
    experiences: [{ title: "전기 실습", period: "", description: text }],
  });
  const help = HelpSchema.parse({ action: "check", section: "지원동기", text, note: text });
  const expected = "연락 (번호 지움) 메일 (이메일 지움) 번호 (번호 지움) 전류 12.5A";
  assert.equal(profile.strengths, expected);
  assert.equal(profile.experiences[0].description, expected);
  assert.equal(help.text, expected);
  assert.equal(help.note, expected);
});
