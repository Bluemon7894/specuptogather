"use client";
import { doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { SavedDoc } from "./types";

export async function postAI(path: "analyze" | "letter" | "interview" | "pick" | "assist" | "record", body: unknown, signal?: AbortSignal) {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("로그인이 필요해요.");
  const res = await fetch(`/api/${path}`, {
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? "처리 중 문제가 생겼어요. 다시 시도해 주세요.");
  }
  return res;
}
function documentRef(jobId: string, expectedUid: string) {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== expectedUid) throw new Error("로그인이 필요해요.");
  return doc(db, "users", uid, "documents", jobId);
}
export async function saveDocument(data: SavedDoc, expectedUid: string) {
  await setDoc(documentRef(data.jobId, expectedUid), { ...data, updatedAt: serverTimestamp() }, { merge: true });
}
// 다른 화면에서 이미 지운 공고가 늦게 끝난 저장 때문에 다시 생기지 않게 한다.
export async function updateDocument(jobId: string, uid: string, changes: Pick<SavedDoc, "letter" | "interview" | "applied">) {
  await updateDoc(documentRef(jobId, uid), { ...changes, updatedAt: serverTimestamp() });
}
