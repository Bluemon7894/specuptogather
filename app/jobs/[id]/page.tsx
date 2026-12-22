import { ViewTransition } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getJob } from "@/lib/jobs";
import { orgPhoto } from "@/lib/org-photos";
import { prettyDate } from "@/lib/catalog";
import { dueText } from "@/lib/due";
import { Type } from "@/components/type";
import { KeepButton } from "@/components/keep";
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
  const due = dueText(job.end), photo = orgPhoto(job);
  return (
    <>
      {/* 기관 사진이 있으면 하늘색 자리에 사진을 깔고, 글자는 흰색으로 바꾼다. 없는 기관은 하늘색 그대로 둔다. */}
      <header data-ink={photo ? "#ffffff" : "#161a24"} data-bar={photo ? undefined : "#bfd4ff"} className={`${photo ? "org-photo" : "tone-sky bg-(--page)"} wrap relative flex min-h-[88svh] flex-col justify-between gap-12 pb-10 pt-24 lg:pb-12 lg:pt-28`}>
        {photo && <img src={`/orgs/${photo.file}.webp`} srcSet={`/orgs/${photo.file}-s.webp 960w, /orgs/${photo.file}.webp 1920w`} sizes="100vw" alt={photo.of} fetchPriority="high" style={{ objectPosition: photo.at }} />}
        <Type as="p" lines={[due]} className={`${photo ? "" : "text-lamp"} !leading-none ${due.startsWith("D-") ? "text-[min(34vw,46svh)]" : "text-[min(19vw,38svh)]"}`} />
        <div className="grid items-end gap-x-16 gap-y-7 lg:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <p className="rise text-lg lg:text-xl">{job.org}</p>
            <ViewTransition name={`job-${job.id}`} share="title" default="none"><h1 className="display mt-2 text-[clamp(2rem,4.6vw,4.6rem)]">{job.title}</h1></ViewTransition>
          </div>
          <div className="rise flex flex-wrap gap-3" style={{ "--i": 6 } as React.CSSProperties}><a href="#compare" className={`btn ${photo ? "btn-white" : ""}`}>나와 맞는지 비교하기</a><KeepButton job={{ id: job.id, title: job.title, org: job.org, end: job.end }} /></div>
        </div>
        {photo && <p className="rise -mt-6 text-[13px] leading-snug" style={{ "--i": 8 } as React.CSSProperties}>{photo.of} · 사진 <a className="underline underline-offset-4" href={photo.page} target="_blank" rel="noreferrer">{photo.by}, {photo.license}</a></p>}
      </header>
      <div className="wrap grid items-start gap-x-20 gap-y-20 pb-40 pt-10 lg:grid-cols-[1fr_30rem] lg:pt-20">
        <article className="min-w-0">
          <dl>
            {facts.map(([k, v]) => <div key={k} className="grid grid-cols-[6rem_1fr] gap-4 border-t border-line py-4 lg:grid-cols-[9rem_1fr]"><dt className="text-soft">{k}</dt><dd className="text-lg">{v}</dd></div>)}
          </dl>
          {sections.map(([k, v]) => <section key={k} className="mt-16"><h2 className="display text-3xl lg:text-4xl">{k}</h2><p className="mt-5 max-w-2xl whitespace-pre-line text-[17px] leading-8 text-ink/90">{v}</p></section>)}
          <div className="mt-16 flex flex-wrap items-center gap-6">{job.url && <a className="btn btn-line" href={job.url} target="_blank" rel="noreferrer">잡알리오에서 원문 보기</a>}<Link href="/jobs" className="link">공고 목록으로</Link></div>
        </article>
        <aside id="compare" className="scroll-mt-28 lg:sticky lg:top-28"><AnalysisPanel job={{ id: job.id, title: job.title, org: job.org, end: job.end }} /></aside>
      </div>
    </>
  );
}
