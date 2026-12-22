import { Suspense } from "react";
import { JobsBoard } from "@/components/jobs-board";
import { PageHead } from "@/components/type";

export const metadata = { title: "채용 공고" };
export default function Page() {
  return (
    <div className="wrap clip relative z-0 pb-36 pt-24 lg:pt-32">
      <PageHead word="JOBS" title="지금 지원할 수 있는 공공기관 공고" />
      <Suspense fallback={<p className="mt-20 text-soft" role="status">공고를 불러오는 중이에요…</p>}>
        <JobsBoard />
      </Suspense>
    </div>
  );
}
