"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { postAI, saveDocument } from "@/lib/client";
import { AnalysisSchema, isProfileReady, type Analysis } from "@/lib/types";
import { LoginLink, useAuth } from "./auth";
import { Reading } from "./reading";

const COLOR = { "충족": "text-lamp", "일부 충족": "text-part", "확인 필요": "text-part", "부족": "text-lack" } as const;

export function AnalysisPanel({ job }: { job: { id: string; title: string; org: string; end: string } }) {
  const { user, profile, loading } = useAuth();
  const [unsaved, setUnsaved] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setAnalysis(null);
    if (!user) return;
    let alive = true;
    getDoc(doc(db, "users", user.uid, "documents", job.id)).then((s) => {
      const saved = AnalysisSchema.safeParse(s.data()?.analysis);
      if (alive && saved.success) setAnalysis((now) => now ?? saved.data);
    }).catch(() => {});
    return () => { alive = false; };
  }, [user, job.id]);

  async function run(retrySave = false) {
    if (!user) return;
    setBusy(true); setError("");
    try {
      const result: Analysis = retrySave && analysis ? analysis : await (await postAI("analyze", { jobId: job.id, profile })).json();
      setAnalysis(result);
      setUnsaved(false);
      await saveDocument({ jobId: job.id, jobTitle: job.title, org: job.org, end: job.end, analysis: result }, user.uid)
        .catch(() => { setUnsaved(true); setError("분석은 끝났지만 계정에 저장하지 못했어요."); });
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    } finally { setBusy(false); }
  }

  return (
    <div>
      <h2 className="display text-3xl lg:text-4xl">내 스펙과 비교</h2>
      {loading ? <p className="mt-3 text-soft">불러오는 중이에요…</p>
        : !user ? <><p className="mt-2 text-soft">로그인하고 스펙을 등록하면 이 공고에 무엇이 부족한지 알려드려요.</p><LoginLink className="btn btn-ink mt-5 w-full">로그인하거나 가입하기</LoginLink></>
        : !isProfileReady(profile) ? <><p className="mt-2 text-soft">전공과 함께 자격증, 기술, 경험 중 하나 이상을 적어 주세요.</p><Link className="btn mt-5 w-full" href="/profile">스펙 등록하기</Link></>
        : <>
          {!analysis && !busy && <p className="mt-2 text-soft">공고 조건과 저장된 스펙을 하나씩 비교해 드려요.</p>}
          {analysis && !busy && <Result key={JSON.stringify(analysis).length} a={analysis} />}
          {busy && <div className="mt-5"><Reading>조건을 하나씩 비교하고 있어요. 30초 정도 걸릴 수 있어요.</Reading></div>}
          {analysis && !busy && (unsaved
            ? <button className="btn mt-8 w-full" onClick={() => run(true)}>분석 다시 저장하기</button>
            : <Link className="btn mt-8 w-full" href={`/documents/${job.id}`}>자소서 쓰기</Link>)}
          <button className={`btn mt-3 w-full ${analysis ? "btn-line" : ""}`} onClick={() => run()} disabled={busy}>{busy ? "비교하는 중" : analysis ? "다시 비교하기" : "AI로 비교하기"}</button>
        </>}
      {error && <p className="mt-4 text-sm text-lack" role="alert">{error}</p>}
    </div>
  );
}

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(to);
  useEffect(() => {
    if (document.documentElement.dataset.motion === "off") return setN(to);
    const from = performance.now();
    let id = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - from) / 1400);
      setN(Math.round(to * (1 - Math.pow(1 - t, 4))));
      if (t < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [to]);
  return <><span aria-hidden>{n}</span><span className="sr-only">{to}</span></>;
}

function Result({ a }: { a: Analysis }) {
  return (
    <div className="mt-4">
      <div className="flex items-end gap-5"><span className="turn display text-[11rem] !leading-none text-lamp"><CountUp to={a.score} /></span><p className="pb-5 text-lg font-semibold">100점 만점<br />조건 일치도</p></div>
      {a.verdict && <p className={`serif mt-5 text-[2rem] leading-tight ${a.verdict === "지금은 어려워요" ? "text-lack" : a.verdict === "보완이 먼저예요" ? "text-part" : "text-lamp"}`}>{a.verdict}</p>}
      <p className="mt-4 text-lg">{a.summary}</p>
      {!!a.limits?.length && <><h3 className="mt-8 text-xl font-semibold">점수를 낮춘 이유</h3><ul className="mt-1 list-disc pl-5">{a.limits.map((x) => <li key={x}>{x}</li>)}</ul></>}
      <p className="mt-5 text-sm text-soft">다른 지원자와 견준다고 보고 일부러 냉정하게 매긴 점수예요. 합격 확률은 아니에요.</p>
      <ul className="mt-8">
        {a.requirements.map((r, i) => (
          <li key={i} className="rise border-t border-line py-4" style={{ "--i": i + 3 } as React.CSSProperties}>
            <p className="flex justify-between gap-3"><span className="font-semibold">{r.name} <span className="text-sm font-normal text-soft">{r.kind}</span></span><b className={`shrink-0 ${COLOR[r.status]}`}>{r.status}</b></p>
            <p className="mt-0.5 text-sm text-soft">{r.reason}</p>
          </li>
        ))}
      </ul>
      <h3 className="mt-8 text-xl font-semibold">내세울 수 있는 점</h3>
      {a.strengths.length ? <ul className="mt-1 list-disc pl-5">{a.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul> : <p className="mt-1 text-soft">이 공고에서 내세울 만한 것은 아직 없어요.</p>}
      <h3 className="mt-8 text-xl font-semibold">지금부터 할 일</h3>
      <ul className="mt-2 space-y-3">{a.actions.map((x, i) => <li key={i}><p className="font-semibold">{x.title} <span className="ml-1 font-normal text-lamp">{x.when}</span></p><p className="text-sm text-soft">{x.detail}</p></li>)}</ul>
    </div>
  );
}
