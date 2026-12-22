"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { postAI, saveDocument } from "@/lib/client";
import { daysLeft } from "@/lib/catalog";
import { dueText } from "@/lib/due";
import { PickSchema, isProfileReady, type Pick } from "@/lib/types";
import { useAuth } from "./auth";
import { useJobs } from "./jobs-board";
import { Reading } from "./reading";
import { PageHead } from "./type";

/* 저장한 스펙으로 지금 접수 중인 공고를 추천한다. 결과는 계정에 남아 다시 들어와도 보인다. */
export function Picks() {
  const { user, profile } = useAuth(), { data, failed, retry } = useJobs(), router = useRouter();
  const [picks, setPicks] = useState<Pick | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [going, setGoing] = useState("");
  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, "users", user.uid, "documents", "_pick")).then((s) => { const p = PickSchema.safeParse(s.data()?.pick); if (p.success) setPicks((now) => now ?? p.data); }).catch(() => {});
  }, [user]);
  const jobs = new Map(data?.jobs.map((j) => [j.id, j]));
  const list = (picks?.picks ?? []).flatMap((p) => { const job = jobs.get(p.jobId); return job && (daysLeft(job.end) ?? 0) >= 0 ? [{ ...p, job }] : []; });
  const available = isProfileReady(profile);
  const showResult = available && !busy && !!picks && (list.length > 0 || picks.picks.length === 0);
  const missing = picks && data && !list.length && picks.picks.length > 0;

  async function run() {
    if (!user) return;
    setBusy(true); setError("");
    try {
      const pick: Pick = await (await postAI("pick", { profile })).json();
      setPicks(pick);
      if (!data || pick.picks.some((entry) => !jobs.has(entry.jobId))) retry();
      await setDoc(doc(db, "users", user.uid, "documents", "_pick"), { pick, updatedAt: serverTimestamp() }).catch(() => setError("추천은 끝났지만 계정에 저장하지 못했어요."));
    } catch (e) { setError(e instanceof Error ? e.message : "다시 시도해 주세요."); } finally { setBusy(false); }
  }
  async function write(job: (typeof list)[number]["job"]) {
    if (!user) return;
    setGoing(job.id); setError("");
    try { await saveDocument({ jobId: job.id, jobTitle: job.title, org: job.org, end: job.end }, user.uid); router.push(`/documents/${job.id}`, { transitionTypes: ["documents-next"] }); }
    catch { setGoing(""); setError("자소서를 만들지 못했어요. 다시 시도해 주세요."); }
  }

  return (
    <>
      <PageHead word="PICK" title="스펙에 맞는 공고" />
      {data?.notice && <p className="mt-5 text-part">{data.notice}</p>}
      {failed && <div className="mt-5" role="alert">공고 목록을 불러오지 못했어요. <button className="link font-semibold" onClick={retry}>다시 불러오기</button></div>}
      {!available ? (
        <div className="rise mt-10"><p className="text-xl">전공과 함께 자격증, 기술, 경험 중 하나 이상을 적으면 추천해 드려요.</p><Link href="/profile" className="btn mt-5">스펙 등록하기</Link></div>
      ) : busy ? <div className="mt-14"><Reading>스펙업 AI 엔진이 공고를 등록한 스펙과 견줘 보고 있어요.</Reading></div> : (
        <div className="rise mt-10 flex flex-wrap items-end justify-between gap-6" style={{ "--i": 5 } as React.CSSProperties}>
          <p className="max-w-3xl text-xl leading-relaxed lg:text-2xl">
            {showResult ? picks.summary : missing
              ? "이전에 추천한 공고가 현재 목록에 없어요. 공고 목록을 새로 불러오거나 다시 추천받아 보세요."
              : <>지금 접수 중인 {data ? `${data.jobs.length.toLocaleString()}건` : "공고"} 가운데 {profile.major} 전공과 적어 둔 경험에 맞는 곳을 이유와 함께 골라 드려요.</>}
          </p>
          {missing && !failed && <button className="link" onClick={retry}>공고 새로고침</button>}
          <button className={`btn shrink-0 ${picks ? "btn-line" : ""}`} onClick={run}>{picks ? "다시 추천받기" : "추천받기"}</button>
        </div>
      )}
      {error && <p className="mt-5 text-lack" role="alert">{error}</p>}
      {showResult && list.length > 0 && <>
        <ol className="mt-14 border-b-[1.5px] border-ink lg:mt-20">
          {list.map(({ job, fit, reason, gap, check }, i) => (
            <li key={job.id} className="rise grid gap-x-10 gap-y-5 border-t-[1.5px] border-ink py-8 lg:grid-cols-[9rem_1fr_15rem] lg:py-12" style={{ "--i": i * 2 + 5 } as React.CSSProperties}>
              <span aria-hidden className="latin text-7xl text-lamp lg:text-[8.5rem]">{i + 1}</span>
              <div className="min-w-0">
                <p className="text-soft">{job.org} · {job.regions.slice(0, 3).join(", ")} · {job.hireTypes.join(", ")} · <b className="whitespace-nowrap text-ink">{dueText(job.end)}</b></p>
                <h2 className="serif mt-2 text-[1.5rem] leading-snug lg:text-[2.2rem] lg:leading-[1.25]"><Link href={`/jobs/${job.id}`}>{job.title}</Link></h2>
                <p className="mt-5 text-lg leading-relaxed"><b className="text-lamp">{fit}</b> · {reason}</p>
                {gap && <p className="mt-2 text-lg leading-relaxed"><b className="text-lack">부족한 점</b> · {gap}</p>}
                <p className="mt-2 text-soft">지원 전에 확인하기: {check}</p>
              </div>
              <div className="flex flex-wrap items-start gap-3 lg:flex-col lg:items-stretch"><button className="btn" disabled={!!going} onClick={() => write(job)}>{going === job.id ? "여는 중" : "여기 자소서 쓰기"}</button><Link href={`/jobs/${job.id}`} className="btn btn-line">공고 자세히 보기</Link></div>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-soft">스펙업 AI 엔진이 공고 내용과 저장한 스펙을 보고 고른 참고 추천이에요. 합격 가능성을 뜻하지 않아요.</p>
      </>}
      {showResult && !!picks.first?.length && (
        <section className="rise mt-16 lg:mt-24" style={{ "--i": 6 } as React.CSSProperties}>
          <h2 className="display text-3xl lg:text-4xl">{picks.picks.length ? "더 준비하면 좋은 것" : "먼저 준비할 것"}</h2>
          <ol className="mt-6 border-b-[1.5px] border-ink">{picks.first.map((x, i) => <li key={i} className="grid gap-x-10 gap-y-2 border-t-[1.5px] border-ink py-6 lg:grid-cols-[19rem_1fr]"><b className="serif text-2xl font-medium">{x.title}</b><p className="text-lg leading-relaxed">{x.detail}</p></li>)}</ol>
          {!picks.picks.length && <Link href="/profile" className="btn mt-8">스펙 고치기</Link>}
        </section>
      )}
    </>
  );
}
