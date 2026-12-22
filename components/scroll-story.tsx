"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import Lenis from "lenis";
import { enableMotion, useMotionOn } from "@/lib/motion-pref";
import { story } from "@/lib/story";

const STEPS = [
  { range: [0.2, 0.28, 0.44, 0.5], title: ["내 전공만", "앞으로 나와요"], body: "공공기관 공고를 전공, 지역, 고용 형태로 골라 보세요. 고졸로 지원할 수 있는 공고만 모았어요." },
  { range: [0.54, 0.61, 0.66, 0.71], title: ["공고를 뒤집으면", "내 위치가 보여요"], body: "자격증과 실습 경험을 공고 조건과 하나씩 비교하고, 무엇부터 채울지 알려드려요." },
  { range: [0.75, 0.83, 1.01, 1.02], title: ["내 경험이", "첫 문장이 돼요"], body: "직접 적은 경험만으로 자소서 초안을 써요. 없는 이야기는 지어내지 않고 빈칸으로 남겨요." },
];

function Line({ p, range, i, children }: { p: MotionValue<number>; range: number[]; i: number; children: string }) {
  const d = i * 0.014;
  const y = useTransform(p, [range[0] + d, range[1] + d, range[2] + d, range[3] + d], ["115%", "0%", "0%", "-115%"]);
  return <span className="-my-[.1em] block overflow-hidden py-[.1em]"><motion.span className="block" style={{ y }}>{children}</motion.span></span>;
}
function Caption({ p, range, title, body, last }: { p: MotionValue<number>; range: number[]; title: string[]; body: string; last: boolean }) {
  const opacity = useTransform(p, [range[0] + 0.03, range[1] + 0.02, range[2], range[3] - 0.01], [0, 1, 1, 0]);
  const events = useTransform(p, (v): "auto" | "none" => (last && v > range[1] ? "auto" : "none"));
  return (
    <motion.div style={{ pointerEvents: events }} className="absolute inset-x-6 top-28 text-[var(--on)] transition-colors duration-500 lg:inset-x-auto lg:left-[max(2.5rem,calc(50vw-38rem))] lg:top-1/2 lg:w-[30rem] lg:-translate-y-1/2">
      <h2 className="display text-[clamp(2.1rem,4.7vw,4.3rem)]">{title.map((t, i) => <Line key={t} p={p} range={range} i={i}>{t}</Line>)}</h2>
      <motion.p style={{ opacity }} className="mt-4 max-w-sm lg:mt-7 lg:text-lg">{body}</motion.p>
      {last && <motion.div style={{ opacity }} className="mt-7 hidden lg:block"><Link href="/profile" className="btn">내 스펙 등록하기</Link></motion.div>}
    </motion.div>
  );
}

const HEAD = [["흩어진", "공고를"], ["나의", "기회로"]];
function Headline() {
  return (
    <h1 className="display text-[clamp(3.1rem,9.6vw,9.4rem)] !leading-[1.1]">
      {HEAD.map((line, n) => <span key={n} className="block">{line.map((w, k) => <span key={w}><span className="mask"><span style={{ "--i": n * 2 + k + 6 } as React.CSSProperties}>{w}</span></span>{k === 0 && " "}</span>)}</span>)}
    </h1>
  );
}
function Lead({ children }: { children?: React.ReactNode }) {
  return (
    <div className="rise lg:max-w-xs" style={{ "--i": 16 } as React.CSSProperties}>
      <p className="text-balance text-base lg:text-lg">직업계고 학생을 위한 공공기관 채용 공고, 스펙 분석, 자소서 준비를 한곳에서.</p>
      <div className="mt-5 flex flex-wrap gap-3"><Link href="/jobs" className="btn">내 전공 공고 보기</Link>{children}</div>
    </div>
  );
}

export function ScrollStory() {
  const on = useMotionOn();
  if (on) return <Story3D />;
  return (
    <section className="mx-auto max-w-6xl px-6 py-24">
      <Headline /><div className="mt-8"><Lead><button className="btn btn-line" onClick={enableMotion}>3D 움직임 켜기</button></Lead></div>
      <div className="mt-28 space-y-20">{STEPS.map((s) => <div key={s.title[0]}><h2 className="display text-4xl lg:text-5xl">{s.title.join(" ")}</h2><p className="mt-4 max-w-xl text-lg text-soft">{s.body}</p></div>)}</div>
    </section>
  );
}

function Story3D() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const { scrollY } = useScroll();
  const p = useSpring(scrollYProgress, { stiffness: 110, damping: 28, mass: 0.4 });
  useMotionValueEvent(p, "change", (v) => { story.progress = Math.min(1, Math.max(0, v)); });
  useMotionValueEvent(scrollY, "change", (y) => {
    const el = ref.current;
    if (el) story.exit = Math.max(0, (y - (el.offsetTop + el.offsetHeight - innerHeight)) / innerHeight);
  });
  useEffect(() => {
    const lenis = new Lenis({ autoRaf: true, lerp: 0.085 });
    return () => { lenis.destroy(); story.progress = story.exit = 0; };
  }, []);

  const opacity = useTransform(p, [0, 0.07, 0.14], [1, 1, 0]);
  const rise = useTransform(p, [0, 0.14], ["0vh", "-22vh"]);
  const introEvents = useTransform(p, (v): "auto" | "none" => (v < 0.08 ? "auto" : "none"));
  const ctaOpacity = useTransform(p, [0.86, 0.92], [0, 1]);
  const ctaEvents = useTransform(p, (v): "auto" | "none" => (v > 0.9 ? "auto" : "none"));
  return (
    <section ref={ref} data-story className="relative -mt-[var(--head,4.1rem)] h-[820vh]" aria-label="서비스 소개">
      <div className="sticky top-0 h-svh overflow-hidden">
        <motion.div style={{ opacity, y: rise, pointerEvents: introEvents }} className="absolute inset-x-6 bottom-8 flex flex-col gap-6 text-[var(--on)] lg:inset-x-[max(2.5rem,calc(50vw-42rem))] lg:bottom-12 lg:flex-row lg:items-end lg:justify-between"><Headline /><Lead /></motion.div>
        {STEPS.map((s, i) => <Caption key={s.title[0]} p={p} {...s} last={i === 2} />)}
        <motion.div style={{ opacity: ctaOpacity, pointerEvents: ctaEvents }} className="absolute inset-x-6 bottom-6 lg:hidden"><Link href="/profile" className="btn w-full">내 스펙 등록하기</Link></motion.div>
      </div>
    </section>
  );
}

function Word({ p, at, children }: { p: MotionValue<number>; at: [number, number]; children: string }) {
  const opacity = useTransform(p, at, [0.12, 1]);
  const y = useTransform(p, at, [26, 0]);
  return <><motion.span className="inline-block" style={{ opacity, y }}>{children}</motion.span>{" "}</>;
}
const WORDS = ["학교 이름보다", "직접 만든 것,", "고친 것,", "끝까지 해낸 것이", "먼저 보이도록."];
export function Statement() {
  const ref = useRef<HTMLDivElement>(null);
  const on = useMotionOn();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.8", "end 0.55"] });
  return (
    <div ref={ref} className="mx-auto max-w-6xl px-6 py-40 lg:py-64">
      <p className="display text-[clamp(2.3rem,7vw,6rem)]">
        {WORDS.map((w, i) => on ? <Word key={w} p={scrollYProgress} at={[i / WORDS.length, (i + 1) / WORDS.length]}>{w}</Word> : `${w} `)}
      </p>
    </div>
  );
}
