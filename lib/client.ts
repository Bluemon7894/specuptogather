"use client";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { SavedDoc } from "./types";

export async function postAI(path: "analyze" | "letter" | "interview" | "pick" | "assist" | "record", body: unknown) {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(`/api/${path}`, {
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
export async function saveDocument(data: SavedDoc) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("로그인이 필요해요.");
  await setDoc(doc(db, "users", uid, "documents", data.jobId), { ...data, updatedAt: serverTimestamp() }, { merge: true });
}
