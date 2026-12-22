import { certificatesIn } from "./catalog.ts";
import { scrub, type Profile, type RecordPart } from "./types.ts";

/* 학교생활기록부 PDF에서 꺼낸 글자를 내 스펙의 칸으로 나눈다. 이용자의 기기 안에서만 돌고, AI를 쓰지 않는다. */

export const RECORD_MAX: Record<RecordPart, number> = { subjects: 8000, activities: 3000, career: 3000, opinion: 2000 };
export type RecordRead = { record: Profile["record"]; awards: { title: string; date: string }[]; certificates: string[]; cut: boolean };
export type PdfItem = { str: string; transform: number[]; width: number; height: number };
type Line = { t: string; x: number; end: number; y: number; h: number; page: number };

const tight = (s: string) => s.replace(/\s/g, "");

// 한 줄에서 가까이 붙은 글자는 잇고, 표의 다른 칸이나 다음 줄이면 끊는다.
export function toLines(items: PdfItem[], page = 0): Line[] {
  const lines: Line[] = [];
  for (const it of items) {
    if (!it.str) continue;
    const [, , , , x, y] = it.transform, now = lines.at(-1), h: number = it.height || now?.h || 10, end = x + it.width;
    const gap = now && Math.abs(y - now.y) < h * 0.4 ? x - now.end : Infinity;
    if (!it.str.trim()) { if (now && gap < h * 0.5) { now.t += " "; now.end = Math.max(now.end, Math.min(end, now.end + h)); } continue; }
    if (now && gap > -h && gap < h * 0.5) { now.t += (gap > h * 0.22 && !/\s$/.test(now.t) ? " " : "") + it.str; now.end = end; }
    else lines.push({ t: it.str, x, end, y, h, page });
  }
  return lines;
}

// 바로 아래에 이어지고 좌우가 겹치면 같은 칸의 다음 줄이다. 칸이 좁아 "진로 / 활동"처럼 나뉜 이름도 이렇게 한 낱말이 된다.
const below = (a: Line, b: Line) => {
  const drop = a.y - b.y, over = Math.min(a.end, b.end) - Math.max(a.x, b.x);
  return a.page === b.page && drop > a.h * 0.6 && drop < a.h * 1.9 && over > Math.min(a.end - a.x, b.end - b.x) * 0.5;
};
function toCells(lines: Line[]): Cell[] {
  const cells: Line[][] = [];
  for (const l of lines) {
    const now = cells.at(-1), last = now?.at(-1);
    if (last && below(last, l) && !headOf(last.t) && !headOf(l.t) && !ENTRY.test(l.t) && !STOP.test(tight(l.t)) && !STOP.test(tight(last.t))) now!.push(l); else cells.push([l]);
  }
  // 줄이 칸 끝까지 꽉 차 있으면 낱말 중간에서도 줄을 바꾸는 문서라, 이을 때 띄우지 않는다.
  const slack = cells.filter((c) => c.length > 2).flatMap((c) => { const right = Math.max(...c.map((l) => l.end)); return c.slice(0, -1).map((l) => right - l.end < l.h * 1.1); });
  const full = slack.length > 0 && slack.filter(Boolean).length / slack.length > 0.75;
  const glueOf = (t: string) => (/\s$/.test(t) ? "" : full && !/[.!?,:]$/.test(t) ? "" : " ");
  return cells.map((c) => ({ t: c.reduce((all, l, i) => all + (i ? glueOf(all) : "") + l.t, ""), glue: glueOf(c.at(-1)!.t) }));
}

type Cell = { t: string; glue: string };
const HEADS: [RegExp, string][] = [
  [/^인적(·|및)?학?적?사항|^학적사항/, "who"], [/^출결상황/, "skip"], [/^수상경력/, "awards"], [/^자격증(및인증)?(취득)?상황/, "certs"], [/^국가직무능력표준/, "skip"], [/^학교폭력/, "skip"],
  [/^창의적체험활동/, "life"], [/^교과학습발달/, "subjects"], [/^독서활동/, "skip"], [/^행동특성및종합의견/, "opinion"], [/^진로희망사항/, "skip"], [/^봉사활동실적/, "off"],
];
const headOf = (s: string) => { const t = tight(s).replace(/^[\d.<[(]+/, ""); return t.length <= 26 ? HEADS.find(([re]) => re.test(t))?.[1] : undefined; };
const LIFE = /^(자율·?자치활동|자율활동|동아리활동|봉사활동|진로활동)$/;
// 표의 칸 이름과 숫자뿐인 칸. 좁은 표에서는 옆 칸 이름과 붙어 나오기도 해서 모두 지웠을 때 남는 것이 없는지 본다.
const NAMES = /창의적체험활동상황|세부능력및특기사항|행동특성및종합의견|특기사항|희망분야|수상명|등급\(위\)|수상연월일|수여기관|참가대상|\(참가인원\)|명칭또는종류|번호또는내용|취득연월일|발급기관|해당사항없음|교과|과목|학년|학기|구분|시간|영역|비고|[\d./()%\-]/g;
const isTable = (t: string) => !t.replace(NAMES, "");
const FOOTER = /^\d+\/\d+$|문서확인번호|발급번호|위변조|정부24|^반\d+번호\d+|이하여백/;
const STOP = /^\[?[1-3]학년\]?$|^(학기|교과|과목)$|^<.+>$|^이수(단위|학점)/;
const GRADE = /^(대상|금상|은상|동상|최우수상?|우수상?|장려상?|공로상?|특상|입선|\d등급?)?(\(?\d+위\)?)?$/;
const ENTRY = /^(\([1-2]학기\))?\s*[가-힣A-Za-z0-9·ⅠⅡⅢ\-()\s]{1,25}\s?:/;
// 모두가 배우는 과목. 자리가 모자랄 때 전공 과목을 남기려고 먼저 뺀다.
const COMMON = /^(\([1-2]학기\))?\s*(국어|공통국어|영어|공통영어|실용영어|수학|공통수학|실용수학|한국사|통합사회|통합과학|과학탐구실험|체육|운동과건강|스포츠생활|음악|미술|문학|독서|화법|언어|기술·?가정|정보|한문|중국어|일본어|생활과|논술|교양|환경|성공적인직업생활)/;

// 이름과 학교 이름은 평가에 쓰이지 않고 블라인드 채용에도 맞지 않아 지운다.
const hide = (s: string, name: string) => scrub(name.length > 2 ? s.replaceAll(name, "(이름)") : s).replace(/[가-힣]{2,14}고등학교/g, "(학교)");

// 칸에 들어갈 길이를 넘으면 공통 과목부터 빼고, 그래도 길면 끝을 자른다.
function fit(parts: string[], max: number): [string, boolean] {
  const all = parts.join("\n");
  if (all.length <= max) return [all, false];
  const kept = parts.filter((p) => !COMMON.test(tight(p.slice(0, 40)))).join("\n");
  return [kept.length <= max ? kept : kept.slice(0, max).replace(/[^.\n]*$/, "") || kept.slice(0, max), true];
}

export function shape(raw: { record: Record<RecordPart, string[]>; awards: { title: string; date: string }[]; certificates: string[] }, name = ""): RecordRead {
  let cut = false;
  const part = (k: RecordPart) => { const [t, c] = fit(raw.record[k].map((s) => hide(s, name).replace(/[ \t]+/g, " ").trim()).filter(Boolean), RECORD_MAX[k]); cut ||= c; return t; };
  const seen = new Set<string>();
  const awards = raw.awards.map((a) => ({ title: hide(a.title, name).trim().slice(0, 100), date: a.date.trim().replace(/^(20\d\d)\s*[.\-/]\s*(\d{1,2})\b.*$/, (_, y, m) => `${y}년 ${Number(m)}월`).slice(0, 30) })).filter((a) => a.title && !seen.has(a.title + a.date) && seen.add(a.title + a.date));
  return { record: { subjects: part("subjects"), activities: part("activities"), career: part("career"), opinion: part("opinion") }, awards: awards.slice(0, 15), certificates: certificatesIn(raw.certificates.join("\n")).slice(0, 30), cut };
}
export const isEmptyRead = (r: RecordRead) => !r.awards.length && !r.certificates.length && !Object.values(r.record).some(Boolean);

// 표의 한 줄은 "상 이름, 등급, 날짜, 준 곳, 참가 대상" 순서다. 날짜를 기준으로 앞의 이름과 등급을 찾는다.
function readAwards(lines: Cell[]) {
  const out: { title: string; date: string }[] = [];
  let cells: string[] = [];
  for (const { t } of lines) {
    const s = t.trim(), day = tight(s).match(/^(.*?)(20\d\d)\.(\d{1,2})\.(\d{1,2})\.?/);
    if (!day) { cells.push(s); continue; }
    if (day[1]) cells.push(s.slice(0, s.search(/20\d\d\s*\./)).trim());
    const row = cells.filter((c) => { const k = tight(c); return k && !isTable(k) && !/^(교내상|교외상)$/.test(k) && !/(교장|학교장|교육감|장관|회장|청장|이사장)$/.test(k) && !/^(전교생|참가자|재학생|[1-3]학년).*|\d+명\)?$/.test(k); });
    const at = row.findLastIndex((c) => GRADE.test(tight(c))), grade = at > 0 ? row.splice(at, 1)[0] : "";
    if (row.length) out.push({ title: [row.join(" "), grade].filter(Boolean).join(" ").replace(/\((\d+)\s+위\)/, "($1위)"), date: `${day[2]}년 ${Number(day[3])}월` });
    cells = [];
  }
  return out;
}

// 생기부 제목을 하나도 찾지 못하면(스캔한 파일, 다른 문서) null을 돌려준다.
export function readRecord(pages: PdfItem[][]): RecordRead | null {
  const split = pages.map((p, n) => toLines(p, n)), key = (l: Line) => tight(l.t).replace(/\d/g, "0"), count = new Map<string, number>();
  for (const p of split) for (const k of new Set(p.map(key))) count.set(k, (count.get(k) ?? 0) + 1);
  // 쪽마다 되풀이되는 머리말과 꼬리말. 표의 칸 이름과 제목은 남긴다.
  const repeated = (l: Line) => { const k = key(l); return pages.length > 2 && count.get(k)! >= Math.max(3, pages.length * 0.6) && !headOf(l.t) && !LIFE.test(k) && !isTable(k) && !GRADE.test(k); };
  const every = split.flat();
  const name = every.map((l) => l.t.match(/성\s*명\s*:?\s*([가-힣]{2,4})(?![가-힣])/)?.[1]).find(Boolean) ?? every[every.findIndex((l) => /^성명:?$/.test(tight(l.t))) + 1]?.t.trim().match(/^[가-힣]{2,4}$/)?.[0] ?? "";
  let at = "", on = false, found = 0;
  const raw = { subjects: [] as string[], activities: [] as string[], career: [] as string[], opinion: [] as string[] };
  const awards: Cell[] = [], certs: string[] = [];
  let open = false, glue = "";
  const put = (k: RecordPart, l: Cell, fresh: boolean) => {
    if (!open || fresh || !raw[k].length) raw[k].push(l.t); else raw[k][raw[k].length - 1] += glue + l.t;
    open = true; glue = l.glue;
  };
  for (const l of toCells(split.flat().filter((x) => !repeated(x) && !FOOTER.test(tight(x.t))))) {
    const t = tight(l.t), head = headOf(l.t);
    if (head) { if (head !== at) open = false; at = head; on = false; if (head !== "skip" && head !== "who") found++; continue; }
    if (at === "awards") awards.push(l);
    else if (at === "certs") certs.push(l.t);
    else if (at === "subjects") {
      if (/^세부능력및특기사항$/.test(t)) { on = true; open = false; }
      else if (STOP.test(t)) { on = false; open = false; }
      else if (on && !isTable(t)) put("subjects", l, ENTRY.test(l.t));
    } else if (at === "life" || at === "career" || at === "off") {
      if (LIFE.test(t)) { at = t === "진로활동" ? "career" : "life"; open = false; }
      else if (isTable(t)) open = open && !/^([1-3]|[1-3]학년|\d+)$/.test(t);
      else if (at !== "off") put(at === "career" ? "career" : "activities", l, false);
    } else if (at === "opinion") { if (isTable(t)) open = false; else put("opinion", l, false); }
  }
  if (!found) return null;
  const read = shape({ record: raw, awards: readAwards(awards), certificates: certs }, name);
  return isEmptyRead(read) ? null : read;
}
