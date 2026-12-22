import Link from "next/link";
import { ScrollStory, Statement } from "@/components/scroll-story";
import { LiveJobs } from "@/components/jobs-board";

export default function Home() {
  return (
    <>
      <ScrollStory />
      <Statement />
      <section className="mx-auto max-w-6xl px-6 pb-32">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="display text-[clamp(2.2rem,5vw,4rem)]">곧 마감하는 공고</h2>
          <Link href="/jobs" className="btn">전체 공고 보기</Link>
        </div>
        <LiveJobs />
      </section>
      <footer className="mx-auto max-w-6xl px-6 pb-10 text-sm text-soft">
        스펙업투게더 · 채용 정보 출처: 재정경제부 공공기관 채용정보(공공데이터포털). 지원 전 원문 공고를 꼭 확인하세요.
      </footer>
    </>
  );
}
