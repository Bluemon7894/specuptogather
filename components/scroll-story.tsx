"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import Lenis from "lenis";

// 서버 화면과 첫 브라우저 화면이 같아야 하므로, 움직임 설정은 화면이 연결된 뒤에 반영한다.
const MOTION = "(prefers-reduced-motion: reduce)";
const useReduced = () => useSyncExternalStore(
  (cb) => { const m = matchMedia(MOTION); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
  () => matchMedia(MOTION).matches,
  () => false,
);

/* 12장의 공고가 흩어짐 → 정렬 → 전공만 남김 → 한 장이 뒤집혀 분석표 → 자소서로 펼쳐진다. */
const W = 176, H = 124;
const POSTS = [
  ["전기·전자", "설비 운영 신입", "D-9"], ["정보통신", "시스템 운영 인턴", "D-4"], ["경영·회계·사무", "일반사무 신입", "D-15"],
  ["기계", "차량 정비 신입", "D-2"], ["전기·전자", "전력 설비 점검", "D-12"], ["건설", "시설 관리 신입", "D-7"],
  ["음식서비스", "조리 담당 채용", "D-5"], ["전기·전자", "승강기 안전 점검", "D-6"], ["보건·의료", "원무 보조 채용", "D-10"],
  ["화학", "분석 보조 신입", "D-3"], ["정보통신", "전산 지원 채용", "D-8"], ["디자인", "홍보물 제작 인턴", "D-11"],
];
const HERO = 7;
// 제목을 가리지 않도록 가장자리에 흩어 둔다: x, y, z, 회전X, 회전Y, 회전Z
const SCATTER = [
  [-560, -250, -120, 18, 34, -14], [-290, -425, -420, -20, 18, 8], [-10, -400, -260, 24, -12, -6], [450, -300, -80, 14, -36, 12],
  [610, -80, -340, -16, -40, -10], [560, 190, 60, -22, -28, 14], [300, 320, -240, -30, -10, -8], [10, 345, -60, -34, 6, 5],
  [-300, 315, -300, -26, 22, 12], [-570, 210, 40, -18, 36, -12], [-650, -30, -380, 10, 44, 16], [330, -470, -620, 30, -20, 18],
];
// 전공에 맞는 세 장은 서로 가리지 않게 비스듬히 앞으로 나온다.
const FRONT: Record<number, [number, number]> = { 0: [-110, -165], 4: [0, 0], 7: [110, 165] };
const clamp = { clamp: true };

function Post({ i, p, spread, rise }: { i: number; p: MotionValue<number>; spread: number; rise: number }) {
  const [field, title, due] = POSTS[i];
  const s = SCATTER[i];
  const col = i % 3, row = Math.floor(i / 3);
  const gx = (col - 1) * (W + 18), gy = (row - 1.5) * (H + 16);
  const keep = field === "전기·전자", hero = i === HERO;
  const [fx, fy] = FRONT[i] ?? [gx, gy + 90];
  const t = [0, 0.1, 0.3, 0.42, 0.54];
  const x = useTransform(p, t, [s[0] * spread, s[0] * spread * 0.94, gx, fx, hero ? 0 : fx], clamp);
  const y = useTransform(p, t, [s[1] * rise, s[1] * rise * 0.94, gy, fy, hero ? 0 : fy], clamp);
  const z = useTransform(p, t, [s[2], s[2] + 60, 0, keep ? 110 : -420, hero ? 160 : -500], clamp);
  const rotateX = useTransform(p, t, [s[3], s[3] * 0.8, 0, 0, 0], clamp);
  const rotateY = useTransform(p, t, [s[4], s[4] * 0.8, 0, 0, 0], clamp);
  const rotateZ = useTransform(p, t, [s[5], s[5] * 0.8, 0, 0, 0], clamp);
  const opacity = useTransform(p, [0.32, 0.42, 0.48, 0.54], [1, keep ? 1 : 0.12, keep ? 1 : 0.08, 0], clamp);
  return (
    <motion.div className="sheet p-4" style={{ width: W, height: H, marginLeft: -W / 2, marginTop: -H / 2, x, y, z, rotateX, rotateY, rotateZ, opacity }}>
      <p className={`text-[13px] font-bold ${keep ? "text-cobalt" : "text-soft"}`}>{field}</p>
      <p className="mt-1 text-[16px] font-bold leading-snug">{title}</p>
      <p className="absolute bottom-3 left-4 text-[13px] text-soft">고졸 가능</p>
      <p className="absolute bottom-3 right-4 text-[13px] font-bold">{due}</p>
    </motion.div>
  );
}

const CHECKS = [["전기기능사", "충족", "text-met"], ["설비 실습 경험", "충족", "text-met"], ["교대근무", "확인 필요", "text-part"], ["승강기기능사", "부족", "text-lack"]];
function Report({ p }: { p: MotionValue<number> }) {
  const rotateY = useTransform(p, [0.54, 0.66], [0, 180], clamp);
  const scale = useTransform(p, [0.5, 0.66], [0.62, 1], clamp);
  const opacity = useTransform(p, [0.5, 0.54], [0, 1], clamp);
  const x = useTransform(p, [0.76, 0.88], [0, -165], clamp);
  const z = useTransform(p, [0.5, 0.66, 0.76, 0.88], [160, 60, 60, -160], clamp);
  const rotateZ = useTransform(p, [0.76, 0.88], [0, -7], clamp);
  return (
    <motion.div className="flip absolute" style={{ width: 300, height: 380, marginLeft: -150, marginTop: -190, x, z, rotateY, rotateZ, scale, opacity }}>
      <div className="face p-7 shadow-xl">
        <p className="text-[15px] font-bold text-cobalt">전기·전자</p>
        <p className="mt-2 text-2xl font-bold leading-snug">승강기 안전 점검</p>
        <p className="absolute bottom-7 left-7 text-soft">고졸 가능</p>
        <p className="absolute bottom-7 right-7 font-bold">D-6</p>
      </div>
      <div className="face p-7 shadow-xl" style={{ transform: "rotateY(180deg)" }}>
        <p className="font-bold">내 스펙과 비교</p>
        <p className="mt-1"><span className="display text-6xl">72</span><span className="text-soft"> / 100</span></p>
        <ul className="mt-4">
          {CHECKS.map(([name, state, color]) => (
            <li key={name} className="flex justify-between border-t border-line py-2.5 text-[15px]"><span>{name}</span><b className={color}>{state}</b></li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
}

function Letter({ p }: { p: MotionValue<number> }) {
  const opacity = useTransform(p, [0.75, 0.79], [0, 1], clamp);
  const rotateX = useTransform(p, [0.76, 0.9], [-105, 0], clamp);
  const y = useTransform(p, [0.76, 0.9], [150, 0], clamp);
  const x = useTransform(p, [0.76, 0.9], [0, 120], clamp);
  return (
    <motion.div className="sheet p-7" style={{ width: 310, height: 390, marginLeft: -155, marginTop: -195, opacity, rotateX, y, x, z: 120, rotateZ: 3, transformOrigin: "50% 100%" }}>
      <p className="text-[15px] font-bold text-cobalt">지원동기</p>
      <p className="display mt-4 text-[20px] leading-[1.9]">현장실습에서 배전반 점검을 맡아 작은 이상도 기록하는 습관을 들였습니다. 그 꼼꼼함으로 매일 이용하는 설비를 안전하게 지키고 싶습니다.</p>
      <p className="absolute bottom-7 left-7 right-7 border-t border-line pt-3 text-[14px] text-soft">내 경험으로 쓴 초안 예시</p>
    </motion.div>
  );
}

function Caption({ p, range, title, body }: { p: MotionValue<number>; range: number[]; title: string; body: string }) {
  const opacity = useTransform(p, range, [0, 1, 1, 0], clamp);
  const y = useTransform(p, range, [44, 0, 0, -44], clamp);
  return (
    <motion.div style={{ opacity, y }} className="pointer-events-none absolute inset-x-6 top-28 lg:inset-x-auto lg:left-[max(2rem,calc(50vw-36rem))] lg:top-1/2 lg:w-[25rem] lg:-mt-28">
      <h2 className="display whitespace-pre-line text-[clamp(1.9rem,4.4vw,3.5rem)]">{title}</h2>
      <p className="mt-3 max-w-sm text-soft lg:mt-5 lg:text-lg">{body}</p>
    </motion.div>
  );
}

const STEPS = [
  { range: [0.2, 0.27, 0.45, 0.5], title: "내 전공만\n앞으로 나와요", body: "공공기관 공고를 전공, 지역, 고용 형태로 골라 보세요. 고졸로 지원할 수 있는 공고만 모았어요." },
  { range: [0.52, 0.59, 0.71, 0.76], title: "공고를 뒤집으면\n내 위치가 보여요", body: "자격증과 실습 경험을 공고 조건과 하나씩 비교하고, 무엇부터 채울지 알려드려요." },
  { range: [0.78, 0.85, 1, 1.01], title: "내 경험이\n첫 문장이 돼요", body: "직접 적은 경험만으로 자소서 초안을 써요. 없는 이야기는 지어내지 않고 빈칸으로 남겨요." },
];

function Intro({ children }: { children?: React.ReactNode }) {
  return (
    <>
      <h1 className="display text-[clamp(2.5rem,7.4vw,6rem)]">흩어진 공고를<br />나의 기회로</h1>
      <p className="mx-auto mt-5 max-w-md text-balance text-lg text-soft">직업계고 학생을 위한 공공기관 채용 공고, 스펙 분석, 자소서 준비를 한곳에서.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/jobs" className="btn">내 전공 공고 보기</Link>{children}</div>
    </>
  );
}

export function ScrollStory() {
  const reduced = useReduced();
  const [forced, setForced] = useState(false);
  if (!reduced || forced) return <Story3D />;
  return (
    <section className="mx-auto max-w-3xl px-6 py-24 text-center">
      <Intro><button className="btn btn-line" onClick={() => setForced(true)}>3D로 보기</button></Intro>
      <div className="mt-24 space-y-16">{STEPS.map((s) => <div key={s.title}><h2 className="display text-4xl">{s.title.replace("\n", " ")}</h2><p className="mt-3 text-lg text-soft">{s.body}</p></div>)}</div>
    </section>
  );
}

function Story3D() {
  const ref = useRef<HTMLElement>(null);
  const [view, setView] = useState({ scale: 1, x: 250, y: 0, spread: 1, rise: 1 });
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const p = useSpring(scrollYProgress, { stiffness: 130, damping: 30, mass: 0.35 });

  useEffect(() => {
    const fit = () => {
      const w = window.innerWidth, h = window.innerHeight;
      setView(w >= 1024
        ? { scale: Math.min(1.1, h / 860, w / 1240), x: Math.min(290, w * 0.2), y: 32, spread: 1, rise: 1 }
        : { scale: Math.min(0.92, w / 610, h / 900), x: 0, y: h * 0.13, spread: 0.64, rise: 1.4 });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    const lenis = new Lenis({ autoRaf: true, lerp: 0.1 });
    return () => lenis.destroy();
  }, []);

  const introOpacity = useTransform(p, [0, 0.1, 0.17], [1, 1, 0], clamp);
  const introScale = useTransform(p, [0, 0.17], [1, 1.16], clamp);
  const introEvents = useTransform(p, (v) => (v < 0.12 ? "auto" : "none"));
  const sceneX = useTransform(p, [0.08, 0.3], [0, view.x], clamp);
  const sceneY = useTransform(p, [0.08, 0.3], [0, view.y], clamp);
  const tiltX = useTransform(p, [0, 0.2, 0.34, 0.5], [0, 12, 24, 0], clamp);
  const tiltY = useTransform(p, [0, 0.2, 0.34, 0.5, 0.75, 1], [0, -10, -20, 0, 0, -8], clamp);
  const endOpacity = useTransform(p, [0.9, 0.96], [0, 1], clamp);
  const endEvents = useTransform(p, (v) => (v > 0.93 ? "auto" : "none"));

  return (
    <section ref={ref} className="relative h-[620vh]" aria-label="서비스 소개">
      <div className="stage sticky top-0 h-svh overflow-hidden">
        <div aria-hidden className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transformStyle: "preserve-3d" }}>
          <motion.div className="scene h-0 w-0" style={{ x: sceneX, y: sceneY, rotateX: tiltX, rotateY: tiltY, scale: view.scale }}>
            {POSTS.map((_, i) => <Post key={i} i={i} p={p} spread={view.spread} rise={view.rise} />)}
            <Report p={p} />
            <Letter p={p} />
          </motion.div>
        </div>
        <motion.div style={{ opacity: introOpacity, scale: introScale, pointerEvents: introEvents }} className="absolute inset-0 flex flex-col items-center justify-center px-6 pb-16 text-center">
          <Intro />
        </motion.div>
        {STEPS.map((s) => <Caption key={s.title} p={p} {...s} />)}
        <motion.div style={{ opacity: endOpacity, pointerEvents: endEvents }} className="absolute inset-x-6 bottom-6 lg:inset-x-auto lg:bottom-[16%] lg:left-[max(2rem,calc(50vw-36rem))]">
          <Link href="/profile" className="btn w-full lg:w-auto">내 스펙 등록하기</Link>
        </motion.div>
      </div>
    </section>
  );
}

function Word({ p, at, children }: { p: MotionValue<number>; at: [number, number]; children: string }) {
  const opacity = useTransform(p, at, [0.14, 1], clamp);
  return <><motion.span className="inline-block" style={{ opacity }}>{children}</motion.span>{" "}</>;
}
export function Statement() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReduced();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.5"] });
  const words = ["학교 이름보다", "직접 만든 것,", "고친 것,", "끝까지 해낸 것이", "먼저 보이도록."];
  return (
    <div ref={ref} className="mx-auto max-w-5xl px-6 py-32 lg:py-48">
      <p className="display text-[clamp(2rem,5.6vw,4.6rem)]">
        {words.map((w, i) => reduced ? `${w} ` : <Word key={i} p={scrollYProgress} at={[i / words.length, (i + 1) / words.length]}>{w}</Word>)}
      </p>
    </div>
  );
}
