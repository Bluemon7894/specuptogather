"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { slide } from "./page-flow";
import { enableMotion, useMotionOn } from "@/lib/motion-pref";

// 배경과 글자색은 언제나 한 쌍으로 바뀐다. 따로 바꾸면 같은 색이 겹쳐 글자가 사라진다.
const FACES = [
  { word: ["스", "펙", "업"], bg: "#1f45c9", ink: "#ffffff", text: "#ffffff" },
  { word: ["투", "게", "더"], bg: "#f5f6f8", ink: "#1f45c9", text: "#161a24" },
  { word: ["J", "O", "B"], bg: "#ffd54a", ink: "#161a24", text: "#161a24" },
];
const HOLD = 3600;

/* 첫 화면. 글자는 평평하지만 앞뒤가 있는 판처럼 반 바퀴씩 돌며 다음 낱말로 바뀐다.
   보이지 않는 면에 다음 글자를 미리 써 두고 돌리므로 세 낱말도 이어진다. */
export function Hero() {
  const on = useMotionOn(), ref = useRef<HTMLElement>(null), [turn, setTurn] = useState(0), [spins, setSpins] = useState([0, 0, 0]), [gone, setGone] = useState(false);
  const now = FACES[turn % 3], front = turn % 2 ? turn - 1 : turn, back = turn % 2 ? turn : Math.max(turn - 1, 0);

  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => { if (!document.hidden && ref.current!.getBoundingClientRect().bottom > innerHeight * 0.9) setTurn((n) => n + 1); }, HOLD);
    return () => clearInterval(id);
  }, [on]);
  useEffect(() => { window.dispatchEvent(new Event("scroll")); }, [turn, gone]); // 메뉴 글자색을 다시 맞춘다
  useEffect(() => {
    if (!on) return;
    const el = ref.current!, lean = () => { const b = el.getBoundingClientRect(); const v = Math.min(1, Math.max(0, -b.top / b.height)); if (b.bottom > 0) el.style.setProperty("--lean", String(v)); setGone(v > 0.3); };
    lean(); window.addEventListener("scroll", lean, { passive: true });
    return () => window.removeEventListener("scroll", lean);
  }, [on]);

  return (
    <section ref={ref} data-ink={gone ? "#161a24" : now.text} data-bar="transparent" className="relative flex h-svh min-h-[36rem] flex-col overflow-hidden pb-9 pt-20 transition-colors duration-700 ease-glide lg:pb-12" style={{ background: now.bg, color: now.text }}>
      <div aria-hidden className="stage"><div className="board select-none">
        {[0, 1, 2].map((i) => (
          <span key={i} className="tile" onPointerEnter={(e) => { if (on && e.pointerType === "mouse") setSpins((all) => all.map((n, k) => (k === i ? n + (e.movementX < 0 ? -1 : 1) : n))); }}>
            <span className="slab" style={{ "--turn": turn, "--spin": spins[i], "--i": i } as React.CSSProperties}>
              {/* 두 면 모두 지금 배경에 맞는 색을 쓴다. 어느 면이 보여도 배경에 묻히지 않는다. */}
              {[front, back].map((n, side) => <span key={side} className={`${side ? "back" : ""} ${n % 3 === 2 ? "latin" : ""}`} style={{ color: now.ink }}>{FACES[n % 3].word[i]}</span>)}
            </span>
          </span>
        ))}
      </div></div>
      <div className="wrap flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[1.6rem] font-bold leading-[1.32] tracking-[-0.035em] lg:text-[2.6rem] lg:leading-[1.28]"><span className="sr-only">스펙업투게더, </span>직업계고 학생의 취업 준비,<br />처음부터 끝까지 함께해요</h1>
          <p className="mt-5 hidden items-center gap-3 text-[17px] [@media(hover:hover)_and_(min-width:64rem)]:flex"><kbd className="latin rounded-md border-[1.5px] border-current px-3 pb-[7px] pt-2 text-[12px] !leading-none">SPACE</kbd>를 누르면 하나씩 설명해 드려요</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/profile" transitionTypes={slide("/", "/profile")} className={`btn ${["btn-white", "", "btn-ink"][turn % 3]}`}>시작하기</Link>
          <Link href="/jobs" transitionTypes={slide("/", "/jobs")} className="btn btn-clear">채용 공고 보기</Link>
          {!on && <button className="btn btn-clear" onClick={enableMotion}>움직임 켜기</button>}
        </div>
      </div>
      <div aria-hidden className="hero-fade" />
    </section>
  );
}

// 마지막 장면. 다시 도는 글자로 끝을 맺는다.
export function Closing() {
  return (
    <>
    <div aria-hidden data-ink="#161a24" data-bar="transparent" className="relative z-10 h-[70svh] bg-linear-to-b from-ground to-lamp" />
    <section data-stop="" data-ink="#ffffff" className="relative z-10 flex min-h-svh flex-col justify-between gap-16 bg-lamp pb-8 pt-28 text-white">
      <div className="wrap">
        <p aria-hidden lang="en" className="latin text-[20vw] !leading-[.86] lg:text-[16.5vw]"><Rolling text="YOUR" /><br /><Rolling text="TURN" /></p>
        <div className="mt-10 flex flex-wrap items-end justify-between gap-8 lg:mt-14">
          <h2 className="display text-[2.2rem] !leading-[1.2] lg:text-[3.6rem]">이제 당신 차례예요</h2>
          <Link href="/profile" transitionTypes={slide("/", "/profile")} className="btn btn-white">스펙 등록하고 시작하기</Link>
        </div>
      </div>
      <footer className="wrap flex flex-col gap-4 text-[15px] lg:flex-row lg:items-end lg:justify-between">
        <p>채용 정보 출처: 재정경제부 공공기관 채용정보(공공데이터포털).<br className="hidden lg:block" /> 지원 전에 원문 공고를 꼭 확인하세요.</p>
        <nav aria-label="바닥 메뉴" className="flex gap-7"><Link className="link" href="/jobs">공고</Link><Link className="link" href="/profile">내 스펙</Link><Link className="link" href="/documents">자소서</Link></nav>
      </footer>
    </section>
    </>
  );
}

/* 화면에 들어올 때 한 글자씩 돌아서는 영어 낱말. 스크롤을 되돌리면 다시 돌아간다. */
export function Rolling({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null), on = useMotionOn();
  useEffect(() => {
    if (!on) return;
    const el = ref.current!, see = new IntersectionObserver(([e]) => { el.dataset.in = e.isIntersecting ? "1" : "0"; }, { rootMargin: "0px 0px -12% 0px" });
    el.dataset.in = "0"; see.observe(el);
    return () => { see.disconnect(); delete el.dataset.in; };
  }, [on]);
  return <span ref={ref} className="rolling inline-block">{[...text].map((c, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{c}</span>)}</span>;
}
