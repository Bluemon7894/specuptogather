import Link from "next/link";
import { Closing, Hero } from "@/components/hero";
import { Features } from "@/components/features";
import { LiveJobs } from "@/components/jobs-board";

export default function Home() {
  return (
    <>
      <Hero />
      <Features />
      <section className="wrap clip relative z-10 bg-ground pb-40 pt-32">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="display text-[clamp(2.2rem,5vw,5.4rem)]">곧 마감하는 공고</h2>
          <Link href="/jobs" className="btn">전체 공고 보기</Link>
        </div>
        <LiveJobs />
      </section>
      <Closing />
    </>
  );
}
