"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { saveDocument } from "@/lib/client";
import { LoginLink, useAuth } from "./auth";

// 공고를 내 지원 목록과 마감 달력에 담는다.
export function KeepButton({ job }: { job: { id: string; title: string; org: string; end: string } }) {
  const { user, loading } = useAuth();
  const [state, setState] = useState<"no" | "saving" | "kept" | "error">("no");
  useEffect(() => {
    setState("no");
    if (!user) return;
    return onSnapshot(doc(db, "users", user.uid, "documents", job.id), { includeMetadataChanges: true }, (snapshot) => {
      if (!snapshot.metadata.hasPendingWrites) setState(snapshot.exists() ? "kept" : "no");
    }, () => setState("error"));
  }, [user, job.id]);
  if (loading) return <button className="btn btn-line" disabled>확인 중</button>;
  if (!user) return <LoginLink className="btn btn-line">달력에 담기</LoginLink>;
  if (state === "kept") return <>
    <Link href="/documents" className="btn btn-line">달력 보기</Link>
    <Link href={`/documents/${job.id}`} className="btn btn-line">자소서 쓰기</Link>
  </>;
  return (
    <button className="btn btn-line" disabled={state === "saving"} onClick={() => {
      setState("saving");
      saveDocument({ jobId: job.id, jobTitle: job.title, org: job.org, end: job.end }, user.uid).then(() => setState("kept"), () => setState("error"));
    }}>{state === "error" ? "담지 못했어요, 다시 누르기" : "달력에 담기"}</button>
  );
}
