"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useMotionValueEvent, useScroll } from "motion/react";
import { Rolling } from "./hero";
import { useMotionOn } from "@/lib/motion-pref";

/* 스크롤 소개. 화면이 한 장씩 겹쳐 올라오고, 멈춰 있는 동안에는 그 기능의 움직임 하나만 보여 준다. */
const JOBS = [
  ["D-1", "차량 정비 분야 고졸 제한경쟁", "기계"], ["D-4", "정보시스템 운영 채용형 인턴", "정보통신"], ["D-9", "전기 설비 분야 고졸 신입직원", "전기·전자"],
  ["D-12", "승강기 안전 점검원", "전기·전자"], ["D-15", "일반사무 신입직원", "경영·사무"], ["D-18", "배전 설비 운영 체험형 인턴", "전기·전자"],
];
const CHECKS = [["전기기능사", "충족"], ["설비 실습 경험", "충족"], ["교대근무 가능", "확인 필요"], ["승강기기능사 우대", "부족"]];
const LETTER = "현장실습에서 배전반 점검을 맡아 작은 이상도 기록하는 습관을 들였습니다. 그 꼼꼼함으로 매일 이용하는 설비를 안전하게 지키고 싶습니다. ";
const BLANK = "[지원 기관에서 하고 싶은 일을 적어 주세요]";
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function Scene({ word, tone, ink, title, body, link, steps, children }: { word: string; tone: string; ink: string; title: string[]; body: string; link: [string, string]; steps: number; children: (p: number) => React.ReactNode }) {
  const ref = useRef<HTMLElement>(null), on = useMotionOn(), [p, setP] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  // 앞 장면이 걷힌 뒤부터 다음 장면이 덮기 전까지를 0~1로 쓴다.
  useMotionValueEvent(scrollYProgress, "change", (v) => setP(Math.round(clamp((v - 0.05) / 0.36) * steps) / steps));
  return (
    <section ref={ref} className={on ? "relative -mt-[100svh] h-[290svh] first:mt-0" : "relative"}>
      <div data-ink={ink} style={{ background: tone, color: ink }} className={`wrap flex flex-col gap-y-6 overflow-hidden pb-8 pt-20 lg:justify-between lg:pb-14 lg:pt-28 ${on ? "sticky top-0 h-svh" : "min-h-svh"}`}>
        <p aria-hidden lang="en" className="latin whitespace-nowrap text-[17vw] lg:text-[min(15.5vw,30svh)]"><Rolling text={word} /></p>
        <div className="grid gap-x-[7vw] gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
          <div>
            <h2 className="display text-[1.9rem] !leading-[1.22] lg:text-[clamp(2.4rem,3.7vw,4rem)]">{title.map((l) => <span key={l} className="block">{l}</span>)}</h2>
            <p className="mt-3 max-w-[25rem] text-pretty text-[17px] lg:mt-6 lg:text-xl lg:leading-relaxed">{body}</p>
            <Link href={link[0]} className="link mt-1 font-semibold underline decoration-2 underline-offset-8 lg:mt-4 lg:text-lg">{link[1]}</Link>
          </div>
          <div className="min-w-0 lg:flex lg:min-h-[44svh] lg:flex-col lg:justify-end">{children(on ? p : 1)}</div>
        </div>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <div>
      <Scene word="FIND" tone="#f5f6f8" ink="#161a24" steps={2} title={["내 전공 공고만", "골라 봐요"]} body="고졸로 지원할 수 있는 공공기관 공고를 모으고, 전공과 지역에 맞는 것만 남겨 드려요." link={["/jobs", "채용 공고 보기"]}>
        {(p) => (
          <div aria-hidden>
            <p className="flex items-baseline justify-between border-b-2 border-ink pb-3 text-[17px] lg:text-xl"><span>전공 <b className="ml-3">{p ? "전기·전자" : "전체"}</b></span><span className="tabular-nums">{p ? 3 : JOBS.length}건</span></p>
            {JOBS.map(([d, t, f]) => (
              <div key={t} className={`grid transition-[grid-template-rows,opacity] duration-700 ease-glide ${p && f !== "전기·전자" ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]"}`}>
                <div className="overflow-hidden"><p className={`flex items-baseline gap-5 border-b border-line transition-[padding] duration-700 ease-glide lg:gap-8 ${p ? "py-5 lg:py-7" : "py-2.5 lg:py-2.5"}`}><span className="serif w-16 shrink-0 text-2xl text-lamp lg:w-24 lg:text-4xl">{d}</span><span className="min-w-0 flex-1 text-[17px] font-semibold lg:text-[1.45rem]">{t}</span><span className="hidden text-soft sm:block">{f}</span></p></div>
              </div>
            ))}
          </div>
        )}
      </Scene>
      <Scene word="MATCH" tone="#1f45c9" ink="#ffffff" steps={72} title={["무엇이 부족한지", "바로 보여요"]} body="자격증과 실습 경험을 공고 조건과 하나씩 비교해요. 부족한 조건과 준비할 일을 알려드려요." link={["/profile", "내 스펙 등록하기"]}>
        {(p) => (
          <div aria-hidden>
            <p className="display text-[6.5rem] !leading-[.95] tabular-nums lg:text-[min(13vw,25svh)]">{Math.round(p * 72)}<span className="font-sans text-xl font-semibold tracking-normal lg:text-2xl"> 점 일치</span></p>
            <ul className="mt-3 lg:mt-6">{CHECKS.map(([k, v], i) => <li key={k} className={`flex justify-between border-t border-white/45 py-2.5 text-[17px] transition-opacity duration-500 lg:py-3 lg:text-xl ${p > (i + 0.5) / 4.6 ? "" : "opacity-0"}`}><span>{k}</span><b>{v}</b></li>)}</ul>
          </div>
        )}
      </Scene>
      <Scene word="WRITE" tone="#ffd54a" ink="#161a24" steps={LETTER.length} title={["내 경험이", "첫 문장이 돼요"]} body="적어 둔 경험만으로 자소서 초안을 써요. 없는 이야기는 지어내지 않고 빈칸으로 남겨 둬요." link={["/documents", "자소서 써 보기"]}>
        {(p) => {
          const n = Math.round(p * LETTER.length);
          return <p aria-hidden className="serif text-[1.45rem] !leading-[1.75] lg:text-[min(2.7vw,2.6rem)]">{LETTER.slice(0, n)}<span className="opacity-0">{LETTER.slice(n)}</span><span className={`text-lamp underline decoration-2 underline-offset-8 transition-opacity duration-500 ${p === 1 ? "" : "opacity-0"}`}>{BLANK}</span></p>;
        }}
      </Scene>
    </div>
  );
}
