"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, Fragment, useCallback, useContext, useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { slide } from "./page-flow";
import { PageHead } from "./type";
import { ProfileSchema, type Profile } from "@/lib/types";

type Ctx = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  error: string;
  logout: () => Promise<void>;
  beforeLogout: React.RefObject<(() => Promise<boolean>) | null>;
  saveProfile: (p: Profile) => Promise<void>;
};
const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const beforeLogout = useRef<(() => Promise<boolean>) | null>(null);

  useEffect(() => {
    let version = 0;
    const unsubscribe = onAuthStateChanged(auth, async (next) => {
      const current = ++version;
      setLoading(true);
      setUser(next);
      setProfile(null);
      setError("");
      if (next) {
        try {
          const snap = await getDoc(doc(db, "users", next.uid));
          if (current !== version) return;
          const parsed = ProfileSchema.safeParse(snap.data());
          if (parsed.success) setProfile(parsed.data);
          else if (snap.exists()) setError("저장된 스펙 형식을 확인하지 못했어요.");
        } catch {
          if (current === version) setError("저장된 스펙을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.");
        }
      }
      if (current === version) setLoading(false);
    });
    return () => { version++; unsubscribe(); };
  }, []);

  const saveProfile = useCallback(async (p: Profile) => {
    const uid = user?.uid;
    if (!uid || auth.currentUser?.uid !== uid) throw new Error("로그인이 필요해요.");
    const clean = ProfileSchema.parse(p);
    await setDoc(doc(db, "users", uid), clean);
    if (auth.currentUser?.uid === uid) setProfile(clean);
  }, [user]);

  async function logout() {
    if (beforeLogout.current && !(await beforeLogout.current())) return;
    if (auth.currentUser?.uid === user?.uid) await signOut(auth);
  }

  return (
    <AuthContext value={{ user, profile, loading, error, logout, beforeLogout, saveProfile }}>
      <Fragment key={user?.uid ?? "guest"}>{children}</Fragment>
    </AuthContext>
  );
}
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider missing");
  return ctx;
}

// 로그인한 뒤 보던 화면으로 돌아오도록 현재 주소를 함께 넘긴다.
export function LoginLink({ className, children }: { className: string; children: React.ReactNode }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  const next = query ? `${path}?${query}` : path;
  const href = path === "/" || path === "/login" ? "/login" : `/login?next=${encodeURIComponent(next)}`;
  return <Link className={className} transitionTypes={slide(path, "/login")} href={href}>{children}</Link>;
}

export function LoginGate({ word, title, children }: { word: string; title: string; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="text-soft" role="status">불러오는 중이에요…</p>;
  if (user) return children;
  return (
    <div>
      <PageHead word={word} title={title} />
      <p className="rise mt-7 text-lg text-soft">로그인하면 스펙과 자소서를 계정에 안전하게 보관해 드려요.</p>
      <LoginLink className="btn btn-ink rise mt-7">로그인하거나 가입하기</LoginLink>
    </div>
  );
}
