import { dateStamp } from "./catalog.ts";
import { hasBody } from "./letter.ts";
import type { Job, SavedDoc } from "./types.ts";

export const DAY = 86_400_000;
export const STAGES = ["준비 중", "지원 완료", "마감"] as const;
type Stage = (typeof STAGES)[number];
export type PlanEntry = SavedDoc & {
  deadline: number | null;
  stage: Stage;
  written: boolean;
  interviewed: boolean;
};

export function planEntries(docs: SavedDoc[], jobs: Job[], today: number): PlanEntry[] {
  const ends = new Map(jobs.map((job) => [job.id, job.end]));
  return docs.map((doc): PlanEntry => {
    // 실제 공고는 연장된 마감일을 반영한다. 날짜가 매일 이동하는 예시 공고는 담은 시점의 날짜를 쓴다.
    const current = ends.get(doc.jobId) ?? "";
    const stored = doc.end ?? "";
    const dates = doc.jobId.startsWith("sample-") ? [stored, current] : [current, stored];
    const end = dates.find((value) => dateStamp(value) !== null) ?? "";
    const deadline = dateStamp(end);
    const stage = doc.applied ? "지원 완료" : deadline !== null && deadline < today ? "마감" : "준비 중";
    return {
      ...doc, end, deadline, stage,
      written: hasBody(doc.letter),
      interviewed: !!doc.interview?.questions?.length,
    };
  }).sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage)
    || (a.deadline ?? Number.MAX_SAFE_INTEGER) - (b.deadline ?? Number.MAX_SAFE_INTEGER));
}

type Task = { at: number; name: string; short: string; doc: PlanEntry; due: boolean; href: string };

export function tasksOf(doc: PlanEntry, today: number): Task[] {
  const end = doc.deadline;
  if (end === null || end > today + 730 * DAY) return [];
  const job = `/jobs/${doc.jobId}`;
  const editor = `/documents/${doc.jobId}`;
  const tasks: Task[] = [];
  if (doc.stage === "준비 중") {
    // 이미 지난 권장 일정은 오늘로 옮긴다.
    const at = (days: number) => Math.max(today, end - days * DAY);
    if (!doc.written) tasks.push({ at: at(7), name: "자소서 초안 쓰기", short: "초안", doc, due: false, href: editor });
    if (!doc.interviewed) tasks.push({ at: at(3), name: "면접 질문 받기", short: "면접", doc, due: false, href: `${editor}?tab=interview` });
    if (end > today) tasks.push({ at: at(1), name: "지원서 제출하기", short: "제출", doc, due: false, href: job });
  }
  tasks.push({ at: end, name: doc.applied ? "접수 마감 (지원했어요)" : "접수 마감", short: "마감", doc, due: true, href: job });
  return tasks;
}

const ymd = (stamp: number) => new Date(stamp).toISOString().slice(0, 10).replaceAll("-", "");
const escapeText = (text: string) => text.replace(/\s+/g, " ").replace(/[\\,;]/g, "\\$&");

// iCalendar 한 줄을 UTF-8 기준 75바이트 이내로 접는다.
function foldLine(line: string) {
  const encoder = new TextEncoder();
  let result = "", bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    bytes += size;
    result += char;
  }
  return result;
}

export function deadlineCalendar(list: PlanEntry[]) {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SpecUpTogether//KO"];
  for (const entry of list) {
    if (entry.deadline === null || entry.stage !== "준비 중") continue;
    lines.push(
      "BEGIN:VEVENT", `UID:${encodeURIComponent(entry.jobId)}@specuptogather`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(entry.deadline)}`, `DTEND;VALUE=DATE:${ymd(entry.deadline + DAY)}`,
      `SUMMARY:${escapeText(entry.org)} 접수 마감`, `DESCRIPTION:${escapeText(entry.jobTitle)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:접수 마감 알림", "TRIGGER:-PT15H", "END:VALARM", "END:VEVENT",
    );
  }
  return [...lines, "END:VCALENDAR", ""].map(foldLine).join("\r\n");
}
