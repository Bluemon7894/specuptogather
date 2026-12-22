import Link from "next/link";
import { Closing, Hero } from "@/components/hero";
import { Features } from "@/components/features";
import { Steps } from "@/components/steps";
import { LiveJobs } from "@/components/jobs-board";

export default function Home() {
  return (
    <>
      <Steps />
      <Hero />
      <Features />
      <div aria-hidden data-ink="#161a24" data-bar="transparent" className="relative z-10 h-[60svh] bg-linear-to-b from-[#bfd4ff] to-ground" />
      <section data-stop="" className="wrap clip relative z-10 bg-ground pb-40 pt-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div><h2 className="display text-[clamp(2.2rem,5vw,5.4rem)]">곧 마감하는 공고</h2><p className="mt-3 text-lg text-soft lg:text-xl">지금 지원할 수 있는 곳이에요. 눌러서 당신과 맞는지 확인해 보세요.</p></div>
          <Link href="/jobs" transitionTypes={["jobs-next"]} className="btn">전체 공고 보기</Link>
        </div>
        <LiveJobs />
      </section>
      <Closing />
    </>
  );
}
