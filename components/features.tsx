"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useMotionValueEvent, useScroll } from "motion/react";
import { CalendarShow } from "./calendar";
import { slide } from "./page-flow";
import { pull } from "./type";
import { useMotionOn } from "@/lib/motion-pref";

/* 스크롤 소개. 화면은 제자리에 멈춰 있고, 장면마다 다른 모양의 그라데이션이 번지며 다음 색으로 넘어간다.
   멈춰 있는 동안 배경은 단색이고, 그 기능의 움직임 하나만 보여 준다. */
const JOBS = [
  ["D-1", "차량 정비 분야 고졸 제한경쟁", "기계"], ["D-4", "정보시스템 운영 채용형 인턴", "정보통신"], ["D-9", "전기 설비 분야 고졸 신입직원", "전기·전자"],
  ["D-12", "승강기 안전 점검원", "전기·전자"], ["D-15", "일반사무 신입직원", "경영·사무"], ["D-18", "배전 설비 운영 체험형 인턴", "전기·전자"],
];
const CHECKS = [["전기기능사", "충족"], ["설비 실습 경험", "충족"], ["교대근무 가능", "확인 필요"], ["승강기기능사 우대", "부족"]];
const LETTER = "현장실습에서 배전반 점검을 맡아 작은 이상도 기록하는 습관을 들였습니다. 그 꼼꼼함으로 매일 이용하는 설비를 안전하게 지키고 싶습니다.";
const PICKS = [["1", "수자원 설비 운영 실무직", "배전반 점검 실습과 이어져요"], ["2", "배전 자동화 성능관리", "PLC 제어 경험을 쓸 수 있어요"], ["3", "시설관리원", "전기기능사가 도움이 돼요"]];
const WIDER = [["충북까지", 5], ["정보통신 분야까지", 4], ["인턴까지", 2]] as const;
const ASKS = ["점검표를 직접 만든 이유가 무엇인가요?", "차단기 온도가 오르는 것을 어떻게 알아챘나요?", "교대근무를 한다면 무엇부터 준비하겠어요?"];
const clamp = (v: number) => Math.min(1, Math.max(0, v));

type Item = { word: string; tone: string; ink: string; steps: number; title: string[]; body: string; link: [string, string]; view: (p: number) => React.ReactNode };

/* t가 0에서 1로 가는 동안 a색 위로 b색이 번진다. 여섯 전환의 모양이 모두 다르다. */
const mix = (t: number, from: number, to: number) => (from + (to - from) * t).toFixed(2);
const SWEEPS: ((a: string, b: string, t: number) => string)[] = [
  // 골라낸 듯 오른쪽 아래 구석에서 빛이 번진다
  (a, b, t) => `radial-gradient(circle at 100% 100%, ${b} ${mix(t, -60, 100)}%, ${a} ${mix(t, 0, 160)}%)`,
  // 조건을 넓히듯 아래에서 차오른다
  (a, b, t) => `linear-gradient(to top, ${b} ${mix(t, -70, 100)}%, ${a} ${mix(t, 0, 170)}%)`,
  // 점수가 나올 자리에서 원으로 퍼진다
  (a, b, t) => `radial-gradient(circle at 62% 58%, ${b} ${mix(t, -60, 100)}%, ${a} ${mix(t, 0, 160)}%)`,
  // 글을 쓰듯 왼쪽에서 오른쪽으로 지나간다
  (a, b, t) => `linear-gradient(105deg, ${b} ${mix(t, -60, 100)}%, ${a} ${mix(t, 0, 160)}%)`,
  // 가장자리부터 어두워지며 가운데로 모인다
  (a, b, t) => `radial-gradient(ellipse at 50% 50%, ${a} ${mix(t, 100, -70)}%, ${b} ${mix(t, 170, 0)}%)`,
  // 달력 일곱 칸이 차례로 열린다
  (a, b, t) => Array.from({ length: 7 }, (_, i) => { const k = clamp(t * 1.9 - i * 0.15); return `linear-gradient(to bottom, ${b} ${mix(k, -80, 100)}%, ${a} ${mix(k, 0, 180)}%) ${(i / 6) * 100}% 0 / 14.4% 100% no-repeat`; }).join(", "),
];

// 메뉴 글자색을 바꾸는 때. 위쪽부터 물드는 장면은 일찍, 아래쪽부터 물드는 장면은 늦게 바꾼다.
const INK_AT = [0.6, 0.7, 0.5, 0.5, 0.3, 0.5];
const HOLD = 0.62; // 한 장면에 쓰는 스크롤 중 멈춰서 보여 주는 비율

export function Features() {
  const on = useMotionOn(), box = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0), [p, setP] = useState(0), [base, setBase] = useState(0);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const at = Math.min(SCENES.length - 0.001, v * (SCENES.length - 1 + HOLD)), i = Math.floor(at), local = at - i, t = clamp((local - HOLD) / (1 - HOLD));
    const a = SCENES[i], b = SCENES[i + 1];
    stage.current!.style.background = b && t > 0 ? SWEEPS[i](a.tone, b.tone, t) : a.tone;
    if (b && t > 0) stage.current!.style.backgroundColor = t < 0.5 ? a.tone : b.tone;
    setShown(!b || t < 0.22 ? i : t > 0.66 ? i + 1 : -1);
    setBase(b && t >= INK_AT[i] ? i + 1 : i);
    setP(local < HOLD ? Math.round(clamp((local - 0.06) / (HOLD - 0.18)) * a.steps) / a.steps : t > 0.66 ? 0 : 1);
  });
  useEffect(() => { window.dispatchEvent(new Event("scroll")); }, [base]); // 메뉴 글자색을 장면에 맞춘다

  if (!on) return <div>{SCENES.map((s) => <div key={s.word} data-stop="" data-ink={s.ink} style={{ background: s.tone, color: s.ink }} className="scene-box wrap min-h-svh"><Content s={s} p={1} /></div>)}</div>;
  return (
    <div ref={box} data-stop={SCENES.map((_, i) => ((i + 0.54) / (SCENES.length - 1 + HOLD)).toFixed(4)).join(" ")} className="relative" style={{ height: `${SCENES.length * 210}svh` }}>
      <div ref={stage} data-ink={SCENES[base].ink} style={{ background: SCENES[0].tone }} className="sticky top-0 h-svh overflow-hidden">
        {SCENES.map((s, i) => <div key={s.word} inert={shown !== i} data-in={shown === i ? "1" : "0"} style={{ color: s.ink }} className={`scene scene-box scene-${s.word.toLowerCase()} wrap absolute inset-0`}><Content s={s} p={i === shown ? p : i < base || (i === base && shown === -1) ? 1 : 0} /></div>)}
      </div>
    </div>
  );
}

function Content({ s, p }: { s: Item; p: number }) {
  return (
    <>
      <p aria-hidden lang="en" style={pull(s.word)} className="word latin whitespace-nowrap text-[17vw] lg:text-[min(15.5vw,30svh)]">{[...s.word].map((c, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{c}</span>)}</p>
      <div className="grid gap-x-[7vw] gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
        <div>
          <h2 className="display text-[1.9rem] !leading-[1.22] lg:text-[clamp(2.4rem,3.7vw,4rem)]">{s.title.map((l, i) => <span key={l} className="line block" style={{ "--i": i } as React.CSSProperties}>{l}</span>)}</h2>
          <div className="line" style={{ "--i": 2 } as React.CSSProperties}>
            <p className="mt-3 max-w-[25rem] text-pretty text-[17px] lg:mt-6 lg:text-xl lg:leading-relaxed">{s.body}</p>
            <Link href={s.link[0]} transitionTypes={slide("/", s.link[0])} className="link mt-1 font-semibold underline decoration-2 underline-offset-8 lg:mt-4 lg:text-lg">{s.link[1]}</Link>
          </div>
        </div>
        <div className="line min-w-0 lg:flex lg:min-h-[44svh] lg:flex-col lg:justify-end" style={{ "--i": 3 } as React.CSSProperties}>{s.view(p)}</div>
      </div>
    </>
  );
}

const SCENES: Item[] = [
  {
    word: "FIND", tone: "#f5f6f8", ink: "#161a24", steps: 2, title: ["전공에 맞는 공고만", "골라서 모아 드려요"], body: "공공기관 공고는 많지만, 고졸로 지원할 수 있는 곳은 일일이 찾아야 해요. 전공과 지역만 고르면 지원할 수 있는 공고만 남겨 드려요.", link: ["/jobs", "공고 찾아보기"],
    view: (p) => (
          <div aria-hidden>
            <p className="flex items-baseline justify-between border-b-2 border-ink pb-3 text-[17px] lg:text-xl"><span>전공 <b className="ml-3">{p ? "전기·전자" : "전체"}</b></span><span className="tabular-nums">{p ? 3 : JOBS.length}건</span></p>
            {JOBS.map(([d, t, f]) => (
              <div key={t} className={`grid transition-[grid-template-rows,opacity] duration-700 ease-glide ${p && f !== "전기·전자" ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]"}`}>
                <div className="overflow-hidden"><p className={`flex items-baseline gap-5 border-b border-line transition-[padding] duration-700 ease-glide lg:gap-8 ${p ? "py-5 lg:py-7" : "py-2.5 lg:py-2.5"}`}><span className="serif w-16 shrink-0 text-2xl text-lamp lg:w-24 lg:text-4xl">{d}</span><span className="min-w-0 flex-1 text-[17px] font-semibold lg:text-[1.45rem]">{t}</span><span className="hidden text-soft sm:block">{f}</span></p></div>
              </div>
            ))}
          </div>
        ),
  },
  {
    word: "PICK", tone: "#ffd54a", ink: "#161a24", steps: 3, title: ["어디에 지원할지", "막막하다면"], body: "스펙업 AI 엔진이 공고 원문까지 읽고 자격증과 경험을 맞춰 봐요. 지원할 만한 곳만 이유와 함께 추천해 드려요.", link: ["/pick", "추천받아 보기"],
    view: (p) => <ol aria-hidden>{PICKS.map(([n, t, why], i) => <li key={n} className={`flex items-center gap-5 border-t border-ink/50 py-4 transition-[opacity,translate] duration-700 ease-glide lg:gap-9 lg:py-6 ${Math.round(p * 3) > i ? "" : "translate-x-10 opacity-0"}`}><span className="latin w-10 shrink-0 text-5xl lg:w-20 lg:text-7xl">{n}</span><span><span className="serif block text-[1.35rem] leading-snug lg:text-[1.9rem]">{t}</span><span className="block lg:text-lg">{why}</span></span></li>)}</ol>,
  },
  {
    word: "MORE", tone: "#bfd4ff", ink: "#161a24", steps: 3, title: ["조건 하나만 넓혀도", "기회가 늘어나요"], body: "맞는 공고가 적어도 괜찮아요. 지역이나 분야를 하나 더하면 몇 건이 늘어나는지 실제 공고로 세어 드려요.", link: ["/jobs", "조건 넓혀 보기"],
    view: (p) => {
          const n = Math.round(p * 3);
          return (
            <div aria-hidden>
              <p className="display text-[6.5rem] !leading-[.95] tabular-nums text-lamp lg:text-[min(13vw,25svh)]">{3 + WIDER.slice(0, n).reduce((sum, w) => sum + w[1], 0)}<span className="font-sans text-xl font-semibold tracking-normal text-ink lg:text-2xl"> 건</span></p>
              <ul className="mt-3 lg:mt-6">{WIDER.map(([k, v], i) => <li key={k} className={`flex items-baseline justify-between border-t border-ink/40 py-2.5 text-[17px] transition-opacity duration-500 lg:py-3 lg:text-xl ${i < n ? "" : "opacity-30"}`}><span>{k}</span><b className="serif text-3xl text-lamp lg:text-4xl">+{v}</b></li>)}</ul>
            </div>
          );
        },
  },
  {
    word: "MATCH", tone: "#1f45c9", ink: "#ffffff", steps: 72, title: ["지금 부족한 것을", "먼저 알려 드려요"], body: "자체 평가 엔진이 자격증 790여 종과 공고 조건을 하나씩 대조해요. 듣기 좋은 말 대신, 갖춘 것과 모자란 것을 그대로 알려 드려요.", link: ["/profile", "스펙 등록하기"],
    view: (p) => (
          <div aria-hidden>
            <p className="display text-[6.5rem] !leading-[.95] tabular-nums lg:text-[min(13vw,25svh)]">{Math.round(p * 72)}<span className="font-sans text-xl font-semibold tracking-normal lg:text-2xl"> 점 일치</span></p>
            <ul className="mt-3 lg:mt-6">{CHECKS.map(([k, v], i) => <li key={k} className={`flex justify-between border-t border-white/45 py-2.5 text-[17px] transition-opacity duration-500 lg:py-3 lg:text-xl ${p > (i + 0.5) / 4.6 ? "" : "opacity-0"}`}><span>{k}</span><b>{v}</b></li>)}</ul>
          </div>
        ),
  },
  {
    word: "WRITE", tone: "#ffd54a", ink: "#161a24", steps: LETTER.length, title: ["당신의 경험이", "첫 문장이 돼요"], body: "자소서가 처음이어도 괜찮아요. 지원할 회사를 고르면 스펙업 AI 엔진이 항목마다 질문하고, 적어 둔 경험을 문장으로 함께 다듬어요.", link: ["/documents", "자소서 써 보기"],
    view: (p) => {
          const n = Math.round(p * LETTER.length);
          return <p aria-hidden className="serif text-[1.45rem] !leading-[1.75] lg:text-[min(2.7vw,2.6rem)]">{LETTER.slice(0, n)}<span className="opacity-0">{LETTER.slice(n)}</span></p>;
        },
  },
  {
    word: "ASK", tone: "#161a24", ink: "#ffffff", steps: 3, title: ["면접에서 받을 질문을", "미리 알려 드려요"], body: "써 둔 자소서와 공고를 함께 읽고 예상 질문을 뽑아요. 왜 묻는지, 어떻게 답하면 좋은지도 설명해 드려요.", link: ["/documents", "면접 질문 받기"],
    view: (p) => <ol aria-hidden>{ASKS.map((q, i) => <li key={q} className={`flex gap-5 border-t border-white/40 py-5 transition-[opacity,translate] duration-700 ease-glide lg:gap-8 lg:py-7 ${Math.round(p * 3) > i ? "" : "translate-y-6 opacity-0"}`}><span className="latin w-12 shrink-0 whitespace-nowrap text-3xl text-[#ffd54a] lg:w-20 lg:text-5xl">Q{i + 1}</span><span className="serif text-[1.3rem] leading-snug lg:text-[1.9rem]">{q}</span></li>)}</ol>,
  },
  {
    word: "PLAN", tone: "#bfd4ff", ink: "#161a24", steps: 16, title: ["마감일은", "저희가 챙길게요"], body: "관심 있는 공고를 담아 두세요. 마감까지 남은 기간과 오늘 할 일을 달력에 정리해 드려요.", link: ["/documents", "달력 보기"],
    view: (p) => <CalendarShow p={p} />,
  },
];
