"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { daysLeft } from "@/lib/catalog";
import { dueText } from "@/lib/due";
import type { SavedDoc } from "@/lib/types";
import { pull } from "./type";

const DAY = 86400_000, WEEK = ["월", "화", "수", "목", "금", "토", "일"], LANES = 4;
const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
const TONES = [["#1f45c9", "#ffffff"], ["#ffd54a", "#161a24"], ["#161a24", "#ffffff"], ["#bfd4ff", "#161a24"]];
const GONE = ["#dcdfe6", "#4a5160"];
export const ymd = (t: number) => new Date(t).toISOString().slice(0, 10).replaceAll("-", "");
const stamp = (s = "") => (/^\d{8}$/.test(s) ? Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6)) : NaN);
const weekday = (t: number) => (new Date(t).getUTCDay() + 6) % 7;
const korean = (t: number) => `${new Date(t).getUTCMonth() + 1}월 ${new Date(t).getUTCDate()}일`;

type Task = { at: number; name: string; short: string; doc: SavedDoc; due: boolean; href: string };
/* 마감일에서 거꾸로 세어 할 일을 놓는다. 이미 지난 날짜의 일은 오늘로 옮기고, 끝낸 일은 뺀다. */
function tasksOf(d: SavedDoc, today: number): Task[] {
  const end = stamp(d.end), left = daysLeft(d.end ?? "") ?? -1, href = `/documents/${d.jobId}`;
  if (Number.isNaN(end) || left > 730) return [];
  const last: Task = { at: end, name: d.applied ? "접수 마감 (지원했어요)" : "접수 마감", short: "마감", doc: d, due: true, href };
  if (left < 0 || d.applied) return [last];
  const at = (n: number) => Math.max(today, end - n * DAY);
  return [
    ...(d.letter ? [] : [{ at: at(7), name: "자소서 초안 쓰기", short: "초안", doc: d, due: false, href }]),
    ...(d.interview ? [] : [{ at: at(3), name: "면접 질문 연습하기", short: "면접", doc: d, due: false, href }]),
    ...(left > 0 ? [{ at: at(1), name: "지원서 제출하기", short: "제출", doc: d, due: false, href: `/jobs/${d.jobId}` }] : []),
    last,
  ];
}

/* 담은 공고의 달력. 오늘부터 마감일까지 남은 기간을 띠로 잇고, 날짜를 누르면 그날 할 일을 보여 준다. */
export function Calendar({ list, onDownload }: { list: SavedDoc[]; onDownload: (list: SavedDoc[]) => void }) {
  const today = Date.parse(new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)), now = new Date(today);
  const month0 = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const tasks = useMemo(() => list.flatMap((d) => tasksOf(d, today)).sort((a, b) => a.at - b.at || Number(a.due) - Number(b.due)), [list, today]);
  const [month, setMonth] = useState(month0), [dir, setDir] = useState(1), [picked, setPicked] = useState<number | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const upcoming = tasks.filter((t) => t.due && t.at >= today && !t.doc.applied), next = tasks.find((t) => t.at >= today);
  const day = picked ?? next?.at ?? today;
  const tone = (d: SavedDoc) => (d.applied || (daysLeft(d.end ?? "") ?? 0) < 0 ? GONE : TONES[Math.max(0, list.filter((x) => !x.applied).indexOf(d)) % TONES.length]);

  const first = Date.UTC(Math.floor(month / 12), month % 12, 1), lastDay = Date.UTC(Math.floor(month / 12), (month % 12) + 1, 0);
  const from = first - weekday(first) * DAY, weeks = Math.ceil((lastDay - from) / DAY / 7 + 1 / 7);
  const to = from + weeks * 7 * DAY - DAY;
  // 마감이 가까운 순으로 네 줄까지 고르고, 긴 띠를 위에 놓아 계단처럼 보이게 한다.
  const all = tasks.filter((t) => t.due).map((t) => ({ t, start: t.at < today || t.doc.applied ? t.at : today, end: t.at })).filter((b) => b.end >= from && b.start <= to);
  const bars = all.slice(0, LANES).sort((a, b) => b.end - b.start - (a.end - a.start)), hidden = all.slice(LANES);

  function turn(to: number) { setDir(to > month ? 1 : -1); setMonth(to); }
  function choose(t: number, focus = false) {
    const m = new Date(t).getUTCFullYear() * 12 + new Date(t).getUTCMonth();
    setPicked(t); if (m !== month) turn(m);
    if (focus) requestAnimationFrame(() => requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-day="${t}"]`)?.focus()));
  }
  const inside = day >= from && day <= to;
  const here = tasks.filter((t) => t.at === day), after = tasks.find((t) => t.at > day);

  return (
    <section className="rise mt-12 lg:mt-20" aria-label="마감 달력" style={{ "--i": 5 } as React.CSSProperties}>
      <p className="serif max-w-4xl text-[1.5rem] leading-snug lg:text-[2.3rem]">{upcoming[0] ? <>{upcoming[0].doc.org}, <span className="whitespace-nowrap text-lamp">{upcoming[0].at === today ? "오늘 마감이에요" : `마감까지 ${(upcoming[0].at - today) / DAY}일 남았어요`}</span></> : "앞으로 마감할 공고가 없어요"}</p>
      <div className="mt-10 grid gap-x-14 gap-y-10 lg:mt-14 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          <div className="flex items-end justify-between gap-4">
            <h2 key={month} className="flex items-end gap-2.5 lg:gap-6" aria-live="polite" aria-label={`${Math.floor(month / 12)}년 ${(month % 12) + 1}월`}>
              <span aria-hidden style={pull(String((month % 12) + 1))} className="turn latin inline-block whitespace-nowrap text-[4.2rem] tabular-nums !leading-[.74] lg:text-[9rem]">{(month % 12) + 1}</span>
              <span aria-hidden className="latin whitespace-nowrap text-[12px] !leading-[1.15] lg:text-2xl">{MONTHS[month % 12]}<br />{Math.floor(month / 12)}</span>
            </h2>
            <div className="flex shrink-0 items-center gap-1.5">
              {month !== month0 && <button className="min-h-11 px-3 text-[15px] font-semibold underline underline-offset-4" onClick={() => choose(today)}>오늘</button>}
              {([[-1, "지난달", "M12.5 4 6.5 10l6 6"], [1, "다음 달", "m7.5 4 6 6-6 6"]] as const).map(([n, name, path]) => <button key={n} className="cal-turn" aria-label={name} onClick={() => turn(month + n)}><svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d={path} /></svg></button>)}
            </div>
          </div>
          <div className="mt-6 grid grid-cols-7 lg:mt-9">{WEEK.map((w, i) => <span key={w} className={`pb-2 pl-1.5 text-sm font-semibold lg:pl-3 lg:text-base ${i > 4 ? "text-soft" : ""}`}>{w}</span>)}</div>
          <div className="overflow-clip border-t-[1.5px] border-ink">
            <div ref={grid} key={month} className="cal-month" style={{ "--d": dir } as React.CSSProperties} onKeyDown={(e) => {
              const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], at = Number((e.target as HTMLElement).dataset.day);
              if (step && at) { e.preventDefault(); choose(at + step * DAY, true); }
            }}>
              {Array.from({ length: weeks }, (_, w) => {
                const a = from + w * 7 * DAY, z = a + 6 * DAY;
                // 일정이 없는 주는 낮게, 띠가 있는 주는 띠 수만큼 높게 만든다.
                const lanes = bars.reduce((n, b, i) => (b.start <= z && b.end >= a ? i + 1 : n), 0), busy = lanes > 0 || tasks.some((x) => x.at >= a && x.at <= z);
                return (
                  <div key={w} className={`cal-week ${busy ? "" : "is-calm"}`} style={{ "--lanes": lanes } as React.CSSProperties}>
                    {WEEK.map((_, i) => {
                      const t = a + i * DAY, mine = tasks.filter((x) => x.at === t), todo = mine.filter((x) => !x.due), more = hidden.filter((b) => b.end === t).length, out = t < first || t > lastDay;
                      return (
                        <button key={i} data-day={t} tabIndex={t === (inside ? day : first) ? 0 : -1} aria-pressed={t === day} className={`cal-day ${out ? "is-out" : ""} ${i > 4 ? "is-end" : ""}`} onClick={() => choose(t)} aria-label={`${korean(t)}${t === today ? ", 오늘" : ""}${mine.length ? `, ${mine.map((x) => `${x.doc.org} ${x.name}`).join(", ")}` : ""}`}>
                          <span className={`cal-num ${t === today ? "is-today" : ""}`}>{new Date(t).getUTCDate()}</span>
                          <span className="cal-todo">{todo.slice(0, 2).map((x, n) => <span key={n} className="flex items-center gap-1.5"><i style={{ background: tone(x.doc)[0] }} /><span className="hidden truncate lg:inline">{x.short}</span></span>)}{todo.length + more > 2 && <span className="hidden lg:inline">+{todo.length + more - 2}</span>}{more > 0 && todo.length + more <= 2 && <span className="hidden lg:inline">마감 {more}</span>}</span>
                        </button>
                      );
                    })}
                    <div className="cal-bars" aria-hidden>
                      {bars.map((b, lane) => {
                        const s = Math.max(b.start, a), e = Math.min(b.end, z);
                        if (s > e) return null;
                        const c = tone(b.t.doc), span = (e - s) / DAY + 1, ends = e === b.end;
                        return <span key={lane} className="cal-bar" style={{ gridRow: lane + 1, gridColumn: `${(s - a) / DAY + 1} / span ${span}`, background: c[0], color: c[1], "--i": lane * 2 + w * 2, borderRadius: `${s === b.start ? 7 : 0}px ${ends ? 7 : 0}px ${ends ? 7 : 0}px ${s === b.start ? 7 : 0}px` } as React.CSSProperties}><span className="truncate">{b.t.doc.org}</span>{ends && span > 1 && <b className="ml-auto shrink-0 pl-2">{b.end < today ? "마감" : dueText(b.t.doc.end!)}</b>}</span>;
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <aside className="xl:pt-3" aria-live="polite">
          <div key={day} className="cal-side border-t-[1.5px] border-ink pt-5 xl:border-t-0 xl:pt-0">
            <p className="flex items-baseline gap-3"><span className="serif text-[2.1rem] leading-none lg:text-[2.7rem]">{korean(day)}</span><span className="text-lg text-soft">{WEEK[weekday(day)]}요일{day === today && ", 오늘"}</span></p>
            {here.length > 0 ? (
              <ul className="mt-6">
                {here.map((t, i) => (
                  <li key={i} className="border-t border-line first:border-t-[1.5px] first:border-ink">
                    <Link href={t.href} className="group flex gap-4 py-4"><i aria-hidden className="mt-1 w-1.5 shrink-0 self-stretch rounded-full" style={{ background: tone(t.doc)[0] }} /><span className="min-w-0"><b className={`block text-lg ${t.due ? "text-lamp" : ""}`}>{t.name}</b><span className="mt-0.5 block text-[15px] leading-snug text-soft group-hover:text-ink">{t.doc.org}<br />{t.doc.jobTitle}</span></span></Link>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-5 text-soft">이날은 할 일이 없어요.</p>}
            {after && <button className="mt-3 min-h-11 text-left text-[15px] font-semibold underline underline-offset-4" onClick={() => choose(after.at)}>다음 할 일은 {korean(after.at)}이에요</button>}
          </div>
          <div className="mt-7 flex flex-wrap gap-2 xl:flex-col xl:items-stretch"><Link href="/pick" transitionTypes={["pick-prev"]} className="btn btn-sm">지원할 회사 더 고르기</Link>{upcoming.length > 0 && <button className="btn btn-line btn-sm" onClick={() => onDownload(upcoming.map((t) => t.doc))}>휴대폰 달력에 넣기</button>}</div>
          <p className="mt-4 text-sm text-soft">할 일 날짜는 마감 7일, 3일, 1일 전에 맞춘 권장 일정이에요.</p>
        </aside>
      </div>
    </section>
  );
}

/* 소개 장면에 쓰는 작은 달력. 스크롤하면 하루씩 지나가며 띠가 자란다. */
const SHOW = [{ name: "수자원 설비 운영 실무직", from: 1, to: 17, tone: 0 }, { name: "배전 자동화 성능관리", from: 1, to: 10, tone: 1 }, { name: "시설관리원", from: 3, to: 5, tone: 2 }];
export function CalendarShow({ p }: { p: number }) {
  const now = 1 + p * 16, marks: Record<number, string> = { 8: "면접", 11: "초안", 15: "면접", 16: "제출" };
  return (
    <div aria-hidden>
      <div className="grid grid-cols-7 border-b-[1.5px] border-ink pb-1.5 text-sm font-semibold lg:text-base">{WEEK.map((w) => <span key={w} className="pl-1 lg:pl-2">{w}</span>)}</div>
      {[0, 1, 2].map((w) => (
        <div key={w} className="relative grid h-[5.6rem] grid-cols-7 border-b border-ink/30 lg:h-[min(9.4rem,15svh)]">
          {WEEK.map((_, i) => { const d = w * 7 + i + 1; return <span key={i} className="flex flex-col justify-between px-1 pb-1 pt-2 lg:px-2 lg:pt-2.5"><span className={`serif text-lg leading-none transition-opacity duration-500 lg:text-2xl ${d <= now ? "" : "opacity-40"}`}>{d}</span><span className={`text-[11px] font-semibold leading-none transition-opacity duration-500 lg:text-sm ${marks[d] && d <= now ? "" : "opacity-0"}`}>{marks[d]}</span></span>; })}
          <div className="absolute inset-x-0 top-[1.9rem] grid gap-[3px] lg:top-[min(2.9rem,5svh)]">
            {SHOW.map((b) => {
              const a = Math.max(b.from, w * 7 + 1), z = Math.min(b.to, w * 7 + 7);
              if (a > z) return null;
              const [bg, ink] = TONES[b.tone], grown = Math.min(1, Math.max(0, (now + 1 - a) / (z - a + 1)));
              return <span key={b.name} className="flex h-[.8rem] items-center overflow-hidden whitespace-nowrap rounded-[4px] text-[0px] font-semibold lg:h-[min(1.6rem,2.7svh)] lg:text-[min(.85rem,1.7svh)]" style={{ marginLeft: `${((a - 1) % 7) * (100 / 7)}%`, width: `${(z - a + 1) * (100 / 7)}%`, background: bg, color: ink, clipPath: `inset(0 ${(1 - grown) * 100}% 0 0 round 4px)`, transition: "clip-path .5s var(--ease-glide)" }}><span className="truncate px-2.5">{b.name}</span>{z === b.to && <b className="ml-auto pr-2.5">마감</b>}</span>;
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
