import { test } from "node:test";
import assert from "node:assert/strict";
import { createLetterSaver, EMPTY, hasBody, plainLetter, readSections, writeSections } from "../lib/letter.ts";

test("기본 문항과 제목만 추가한 문항은 작성한 답변으로 세지 않는다", () => {
  const parts = readSections(EMPTY);
  assert.equal(parts.length, 4);
  assert.equal(writeSections(parts), EMPTY);
  parts.push({ head: "협업 경험", body: "" });
  assert.equal(hasBody(writeSections(parts)), false);
  parts[4].body = "팀원과 회로를 검토했습니다.\n배선을 수정했습니다.";
  assert.deepEqual(readSections(writeSections(parts)), parts);
  assert.equal(plainLetter(writeSections(parts)), "협업 경험\n팀원과 회로를 검토했습니다.\n배선을 수정했습니다.");
});

test("기존 자소서의 제목 없는 본문과 줄바꿈을 보존한다", () => {
  const text = "첫 문단\r\n\r\n## 지원동기\r\n첫 줄\r\n둘째 줄";
  assert.equal(plainLetter(text), "첫 문단\n\n지원동기\n첫 줄\n둘째 줄");
  assert.equal(readSections("")[0].body, "");
  assert.equal(writeSections(readSections(text)), text.replaceAll("\r", ""));
});

test("이전 저장이 끝나도 다음 편집은 대기 상태를 유지하며 이동 직전에 저장한다", async () => {
  const first = Promise.withResolvers();
  const writes = [];
  const states = [];
  const saver = createLetterSaver(async (value) => {
    writes.push(value);
    if (writes.length === 1) await first.promise;
  }, (state) => states.push(state));
  saver.stage("초안");
  const saving = saver.flush();
  saver.stage("수정 중");
  saver.stage("마지막 수정");
  first.resolve();
  await saving;
  assert.equal(states.at(-1), "pending");
  assert.equal(saver.isDirty(), true);
  await Promise.all([saver.flush(), saver.flush()]);
  assert.deepEqual(writes, ["초안", "마지막 수정"]);
  assert.equal(states.at(-1), "saved");
  assert.equal(saver.isDirty(), false);
});

test("실패한 저장은 재시도할 수 있고 초기화한 문서는 빈 글로 저장한다", async () => {
  const writes = [];
  const saver = createLetterSaver(async (text) => {
    writes.push(text);
    if (writes.length === 1) throw new Error("offline");
  }, () => {});
  saver.stage("복구할 글");
  assert.equal(await saver.flush(), false);
  assert.equal(saver.isDirty(), true);
  assert.equal(await saver.flush(), true);
  saver.stage(EMPTY);
  await saver.flush();
  assert.deepEqual(writes, ["복구할 글", "복구할 글", ""]);
});
