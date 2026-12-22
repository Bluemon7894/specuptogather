import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, deadlineCalendar, planEntries, tasksOf } from "../lib/plan.ts";

const today = Date.UTC(2026, 11, 29);
const saved = { jobId: "100", org: "가상공단", jobTitle: "신입 채용", end: "20261231" };
const entry = (changes = {}) => planEntries([{ ...saved, ...changes }], [], today)[0];

test("마감 당일은 준비 중이며, 지원 완료는 마감 후에도 유지된다", () => {
  assert.equal(entry({ end: "20261229" }).stage, "준비 중");
  assert.equal(entry({ end: "20261228" }).stage, "마감");
  const applied = entry({ end: "20261228", applied: true });
  assert.equal(applied.stage, "지원 완료");
  assert.deepEqual(tasksOf(applied, today).map((task) => task.short), ["마감"]);
});

test("실제 공고의 연장과 과거 기록의 누락 날짜를 반영하고, 잘못된 날짜는 일정에서 뺀다", () => {
  const jobs = [{ id: "100", end: "20270103" }, { id: "sample-1", end: "20270104" }];
  assert.equal(planEntries([saved], jobs, today)[0].end, "20270103");
  assert.equal(planEntries([{ ...saved, end: undefined }], jobs, today)[0].end, "20270103");
  assert.equal(planEntries([{ ...saved, jobId: "sample-1" }], jobs, today)[0].end, saved.end);
  for (const end of [undefined, "20270229", "99991231"]) {
    assert.deepEqual(tasksOf(entry({ end }), today), []);
  }
});

test("제목만 저장한 자소서는 미작성이고 면접 일정은 해당 탭으로 연결된다", () => {
  const pending = entry({ letter: "## 지원동기\n\n## 직무 역량\n", interview: { questions: [] } });
  const tasks = tasksOf(pending, today);
  assert.deepEqual(tasks.map((task) => task.at), [today, today, today + DAY, today + 2 * DAY]);
  assert.equal(tasks[1].href, "/documents/100?tab=interview");
  const ready = entry({ letter: "직접 작성한 글", interview: { questions: [{ question: "왜 지원했나요?" }] } });
  assert.deepEqual(tasksOf(ready, today).map((task) => task.short), ["제출", "마감"]);
});

test("달력 파일은 지원할 공고만 담고 한글 제목과 연말의 종료일을 보존한다", () => {
  const title = "공공기관, 채용; 공고 ".repeat(10);
  const text = deadlineCalendar([entry({ jobTitle: title }), entry({ applied: true }), entry({ end: "20261101" })]);
  assert.equal(text.match(/BEGIN:VEVENT/g).length, 1);
  assert.ok(text.includes("DTEND;VALUE=DATE:20270101"));
  assert.ok(text.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
  const unfolded = text.replaceAll("\r\n ", "");
  assert.ok(unfolded.includes("DESCRIPTION:" + "공공기관\\, 채용\\; 공고 ".repeat(10)));
});
