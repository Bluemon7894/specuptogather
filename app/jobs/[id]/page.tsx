import Link from "next/link";
import { ViewTransition } from "react";
import { notFound } from "next/navigation";
import { getJob } from "@/lib/jobs";
import { label, prettyDate } from "@/lib/catalog";
import { Deadline } from "@/components/jobs-board";
import { AnalysisPanel } from "@/components/analysis-panel";

export const metadata = { title: "공고 상세" };
export const maxDuration = 30;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const job = await getJob((await params).id);
  if (!job) notFound();
  const facts = [
    ["접수 기간", `${prettyDate(job.start)} ~ ${prettyDate(job.end)}`], ["근무 지역", job.regions.join(", ")],
    ["고용 형태", job.hireTypes.join(", ")], ["학력", job.education.join(", ")], ["경력", job.career],
    ["채용 인원", job.headcount ? `${job.headcount}명` : ""],
  ].filter(([, v]) => v);
  const sections = [["지원 자격", job.qualification], ["우대 사항", job.preference], ["전형 절차", job.process]].filter(([, v]) => v);
  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-8 lg:px-6">
      <Link href="/jobs" className="inline-flex min-h-11 items-center text-soft hover:text-ink">공고 목록으로</Link>
      <div className="mt-2 grid items-start gap-8 lg:grid-cols-[1fr_24rem]">
        <ViewTransition name={`job-${job.id}`} share="sheet" default="none">
        <article className="card p-6 lg:p-10">
          <div className="flex justify-between gap-4"><p className="font-semibold text-soft">{job.org}</p><Deadline end={job.end} /></div>
          <h1 className="mt-2 display mt-3 text-3xl lg:text-[2.7rem]">{job.title}</h1>
          <p className="mt-4 flex flex-wrap gap-1.5">{job.fields.map((f) => <span key={f} className="tag">{label(f)}</span>)}</p>
          <dl className="mt-6 grid gap-x-8 gap-y-3 border-y border-line py-5 sm:grid-cols-2">
            {facts.map(([k, v]) => <div key={k} className="flex gap-4"><dt className="w-20 shrink-0 text-soft">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
          </dl>
          {sections.map(([k, v]) => <section key={k} className="mt-7"><h2 className="text-lg font-bold">{k}</h2><p className="mt-2 whitespace-pre-line">{v}</p></section>)}
          {job.url && <a className="btn btn-line mt-8" href={job.url} target="_blank" rel="noreferrer">잡알리오에서 원문 보기</a>}
        </article>
        </ViewTransition>
        <aside className="rise lg:sticky lg:top-24"><AnalysisPanel job={{ id: job.id, title: job.title, org: job.org }} /></aside>
      </div>
    </div>
  );
}
