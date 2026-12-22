import Link from "next/link";
import { ScrollStory, Statement } from "@/components/scroll-story";
import { LiveJobs } from "@/components/jobs-board";

export default function Home() {
  return (
    <>
      <ScrollStory />
      <Statement />
      <section className="bg-ink text-white">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="display text-4xl lg:text-5xl">곧 마감하는 공고</h2>
          <LiveJobs />
          <Link href="/jobs" className="btn btn-line mt-10">전체 공고 보기</Link>
        </div>
      </section>
      <footer className="mx-auto max-w-6xl px-6 py-10 text-sm text-soft">
        스펙업투게더 · 채용 정보 출처: 재정경제부 공공기관 채용정보(공공데이터포털). 지원 전 원문 공고를 꼭 확인하세요.
      </footer>
    </>
  );
}
