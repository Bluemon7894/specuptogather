// 생기부 PDF에서 꺼낸 글자가 맞는 칸으로 들어가는지 확인한다. 모두 지어낸 내용이다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readRecord, RECORD_MAX, shape } from "../lib/record.ts";
import { certificatesIn } from "../lib/catalog.ts";
import { ProfileSchema, emptyProfile } from "../lib/types.ts";

// [글자, 왼쪽, 위쪽]. 10포인트 글자 하나를 10으로 셈한다.
const page = (...cells) => cells.map(([str, x, y]) => ({ str, transform: [10, 0, 0, 10, x, y], width: str.length * 10, height: 10 }));
const first = page(
  ["1. 인적·학적사항", 40, 780], ["성명: 김가상", 40, 760], ["080101-3123456", 200, 760],
  ["3. 수상경력", 40, 700], ["구분", 40, 680], ["수상명", 100, 680], ["등급(위)수상연월일", 260, 680],
  ["교내상", 40, 650], ["전공실기대회", 100, 650], ["(전기 부문)", 100, 638], ["은상(2", 260, 650], ["위)", 270, 638], ["2025.05.20.", 330, 650], ["가온공업고등학교장", 450, 650], ["2학년(120명)", 560, 650],
  ["교내상", 40, 610], ["개근상", 100, 610], ["2025.12.30.", 330, 610], ["가온공업고등학교장", 450, 610], ["전교생(700명)", 560, 610],
  ["4. 자격증 및 인증 취득상황", 40, 560], ["자격증", 40, 530], ["전기기능사", 100, 530], ["2025.09.12.", 330, 530],
);
const second = page(
  ["5. 창의적 체험활동상황", 40, 780], ["2", 40, 740], ["동아리", 60, 740], ["활동", 65, 728], ["34", 110, 740], ["태양광 충전기를 제작하며 배선을 맡음.", 150, 740],
  ["진로활동", 60, 690], ["30", 110, 690], ["발전소를 견학하고 보전 업무를 조사함.", 150, 690],
  ["봉사활동실적", 40, 640], ["2025.03.10.", 40, 620], ["교내 환경 정화", 200, 620],
);
const third = page(
  ["6. 교과학습발달상황", 40, 780], ["[2학년]", 40, 760], ["전기설비", 100, 740], ["95/75.3(10.1)", 250, 740], ["과목", 40, 700], ["세부능력 및 특기사항", 200, 700],
  ["문학: 소설을 읽고 발표함.", 40, 680], ["전기설비: 자기 유지 회로를 스스로 설계함.", 40, 668],
);
const fourth = page(["그리고 전기기사를 목표로 공부함.", 40, 780], ["8. 행동특성 및 종합의견", 40, 700], ["김가상은 도구를 정리하는 일을 먼저 함. 010-1234-5678", 100, 660]);
const read = readRecord([first, second, third, fourth]);

test("생기부의 항목마다 맞는 칸에 들어간다", () => {
  assert.equal(read.record.subjects, "문학: 소설을 읽고 발표함.\n전기설비: 자기 유지 회로를 스스로 설계함. 그리고 전기기사를 목표로 공부함.");
  assert.equal(read.record.activities, "태양광 충전기를 제작하며 배선을 맡음.");
  assert.equal(read.record.career, "발전소를 견학하고 보전 업무를 조사함.");
});
test("수상은 이름, 등급, 받은 때만 읽는다", () => {
  assert.deepEqual(read.awards, [{ title: "전공실기대회 (전기 부문) 은상(2위)", date: "2025년 5월" }, { title: "개근상", date: "2025년 12월" }]);
});
test("자격증은 취득 표에 있는 것만 인정한다", () => {
  assert.deepEqual(read.certificates, ["전기기능사"], "세특에 목표로 적힌 전기기사는 가진 것이 아니다");
  assert.deepEqual(certificatesIn("전기공사산업기사 12345"), ["전기공사산업기사"]);
});
test("이름, 학교, 번호는 남기지 않는다", () => {
  assert.equal(read.record.opinion, "(이름)은 도구를 정리하는 일을 먼저 함. (번호 지움)");
  assert.doesNotMatch(JSON.stringify(read), /김가상|가온|3123456|1234-5678/);
});
test("생기부가 아니거나 글자가 없는 PDF는 읽은 척하지 않는다", () => {
  assert.equal(readRecord([page(["전기 회로 실습 교재", 40, 700])]), null);
  assert.equal(readRecord([[], []]), null);
});
test("길면 공통 과목부터 덜어내고 저장할 수 있는 길이로 맞춘다", () => {
  const long = (name, n) => `${name}: ${"회로를 점검함. ".repeat(n)}`;
  const got = shape({ record: { subjects: [long("국어", 500), long("전기설비", 600)], activities: [long("동아리", 900)], career: [], opinion: [] }, awards: [], certificates: [] });
  assert.ok(got.cut && got.record.subjects.startsWith("전기설비") && !got.record.subjects.includes("국어"));
  for (const k of Object.keys(RECORD_MAX)) assert.ok(got.record[k].length <= RECORD_MAX[k], k);
  assert.ok(ProfileSchema.safeParse({ ...emptyProfile, record: got.record }).success);
});
test("AI가 날짜를 다른 모양으로 적어도 똑같이 맞춘다", () => {
  const dates = ["2025.05.20.", "2025-5-20", "2025년 5월"].map((date) => shape({ record: { subjects: [], activities: [], career: [], opinion: [] }, awards: [{ title: "은상", date }], certificates: [] }).awards[0].date);
  assert.deepEqual(dates, ["2025년 5월", "2025년 5월", "2025년 5월"]);
});
