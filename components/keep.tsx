"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { saveDocument } from "@/lib/client";
import { LoginLink, useAuth } from "./auth";

// 공고를 내 지원 목록과 마감 달력에 담는다.
export function KeepButton({ job }: { job: { id: string; title: string; org: string; end: string } }) {
  const { user } = useAuth();
  const [state, setState] = useState<"no" | "saving" | "kept" | "error">("no");
  useEffect(() => {
    setState("no");
    if (!user) return;
    let alive = true;
    getDoc(doc(db, "users", user.uid, "documents", job.id)).then((s) => { if (alive && s.exists()) setState("kept"); }).catch(() => {});
    return () => { alive = false; };
  }, [user, job.id]);
  if (!user) return <LoginLink className="btn btn-line">달력에 담기</LoginLink>;
  if (state === "kept") return <Link href="/documents" className="btn btn-line">담았어요, 달력 보기</Link>;
  return (
    <button className="btn btn-line" disabled={state === "saving"} onClick={() => {
      setState("saving");
      saveDocument({ jobId: job.id, jobTitle: job.title, org: job.org, end: job.end }).then(() => setState("kept"), () => setState("error"));
    }}>{state === "error" ? "담지 못했어요, 다시 누르기" : "달력에 담기"}</button>
  );
}
