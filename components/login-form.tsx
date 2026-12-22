"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FirebaseError } from "firebase/app";
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "./auth";
import { PageHead } from "./type";

const ERRORS: Record<string, string> = {
  "auth/email-already-in-use": "이미 가입한 이메일이에요. 로그인으로 바꿔서 시도해 주세요.",
  "auth/invalid-credential": "이메일이나 비밀번호가 맞지 않아요.",
  "auth/user-not-found": "이메일이나 비밀번호가 맞지 않아요.",
  "auth/wrong-password": "이메일이나 비밀번호가 맞지 않아요.",
  "auth/invalid-email": "이메일 주소를 다시 확인해 주세요.",
  "auth/weak-password": "비밀번호가 너무 쉬워요. 더 길게 만들어 주세요.",
  "auth/too-many-requests": "시도가 너무 많았어요. 잠시 후 다시 해 주세요.",
  "auth/network-request-failed": "인터넷 연결을 확인해 주세요.",
  "auth/operation-not-allowed": "지금은 이메일로 로그인할 수 없어요. 잠시 후 다시 시도해 주세요.",
  "auth/configuration-not-found": "지금은 로그인할 수 없어요. 잠시 후 다시 시도해 주세요.",
};
const message = (e: unknown) =>
  ERRORS[e instanceof FirebaseError ? e.code : ""] ?? "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

// 다른 사이트로 보내는 주소는 무시한다.
function nextPath() {
  const next = new URLSearchParams(location.search).get("next");
  if (!next) return null;
  try {
    const url = new URL(next, location.origin);
    if (url.origin !== location.origin || url.pathname.startsWith("//") || url.pathname === "/login") return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return null; }
}

export function LoginForm() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const signup = mode === "signup";

  useEffect(() => {
    if (!loading && user) router.replace(nextPath() ?? "/profile");
  }, [user, loading, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      await (signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, email.trim(), password);
    } catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  }
  async function reset() {
    setError(""); setNotice("");
    if (!email.trim()) return setError("비밀번호를 바꿀 이메일을 먼저 입력해 주세요.");
    setBusy(true);
    try {
      auth.languageCode = "ko";
      await sendPasswordResetEmail(auth, email.trim());
      setNotice("가입한 이메일이라면 비밀번호 변경 메일이 도착해요. 스팸함도 확인해 주세요.");
    } catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="grid w-full items-end gap-x-20 gap-y-10 lg:grid-cols-[1fr_24rem]">
      <PageHead key={mode} size="text-[14.4vw] lg:text-[10vw]" word={signup ? "SIGN UP" : "LOG IN"} title={signup ? "만나서 반가워요" : "다시 만나서 반가워요"} />
      <div className="rise">
      <label className="mt-7 block"><span className="label">이메일</span>
        <input className="field" type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="mt-4 block"><span className="label">비밀번호</span>
        <input className="field" type="password" name="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={signup ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {signup && <p className="mt-1 text-sm text-soft">8자 이상, 다른 사이트에서 쓰지 않는 비밀번호로 만들어 주세요.</p>}
      {error && <p className="mt-4 text-lack" role="alert">{error}</p>}
      {notice && <p className="mt-4 text-met" role="status">{notice}</p>}
      <button className="btn btn-ink mt-6 w-full" disabled={busy}>{busy ? "확인하는 중" : signup ? "가입하기" : "로그인"}</button>
      <div className="mt-3 flex flex-wrap justify-between text-[15px] text-soft">
        <button type="button" className="link" disabled={busy} onClick={() => { setMode(signup ? "login" : "signup"); setError(""); setNotice(""); }}>{signup ? "이미 계정이 있어요" : "처음이라면 회원가입"}</button>
        {!signup && <button type="button" className="link" disabled={busy} onClick={reset}>비밀번호를 잊었어요</button>}
      </div>
      </div>
    </form>
  );
}
