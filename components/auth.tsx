"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { FirebaseError } from "firebase/app";
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { ProfileSchema, type Profile } from "@/lib/types";

type Ctx = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  error: string;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  saveProfile: (p: Profile) => Promise<void>;
};
const AuthContext = createContext<Ctx | null>(null);

const LOGIN_ERRORS: Record<string, string> = {
  "auth/popup-closed-by-user": "",
  "auth/cancelled-popup-request": "",
  "auth/popup-blocked": "팝업이 차단됐어요. 이 사이트의 팝업을 허용한 뒤 다시 눌러 주세요.",
  "auth/unauthorized-domain": "이 주소가 Firebase 승인된 도메인에 없어요. Authentication 설정에 추가해 주세요.",
  "auth/operation-not-allowed": "Firebase에서 Google 로그인이 아직 켜져 있지 않아요.",
  "auth/configuration-not-found": "Firebase에서 Authentication을 아직 시작하지 않았어요.",
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(
    () =>
      onAuthStateChanged(auth, async (next) => {
        setLoading(true);
        setUser(next);
        setProfile(null);
        if (next) {
          try {
            const snap = await getDoc(doc(db, "users", next.uid));
            const parsed = ProfileSchema.safeParse(snap.data());
            if (auth.currentUser?.uid === next.uid && parsed.success) setProfile(parsed.data);
            setError("");
          } catch {
            setError("저장된 스펙을 불러오지 못했어요. 인터넷 연결이나 Firestore 설정을 확인해 주세요.");
          }
        }
        setLoading(false);
      }),
    [],
  );

  const login = useCallback(async () => {
    setError("");
    // 카카오톡 안의 브라우저에서는 Google 로그인이 막히므로 기본 브라우저로 연다.
    if (/KAKAOTALK/i.test(navigator.userAgent)) {
      location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`;
      return;
    }
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (e) {
      const code = e instanceof FirebaseError ? e.code : "";
      setError(LOGIN_ERRORS[code] ?? "로그인하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  }, []);

  const saveProfile = useCallback(async (p: Profile) => {
    if (!auth.currentUser) throw new Error("로그인이 필요해요.");
    const clean = ProfileSchema.parse(p);
    await setDoc(doc(db, "users", auth.currentUser.uid), clean);
    setProfile(clean);
  }, []);

  return (
    <AuthContext value={{ user, profile, loading, error, login, logout: () => signOut(auth), saveProfile }}>
      {children}
    </AuthContext>
  );
}
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider missing");
  return ctx;
}

export function LoginGate({ title, children }: { title: string; children: React.ReactNode }) {
  const { user, loading, login, error } = useAuth();
  if (loading) return <p className="py-24 text-center text-soft" role="status">불러오는 중이에요…</p>;
  if (user) return children;
  return (
    <div className="card mx-auto my-12 max-w-md p-8 text-center">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="mt-2 text-soft">구글 계정으로 로그인하면 스펙과 자소서가 내 계정에만 저장돼요.</p>
      <button className="btn mt-6 w-full" onClick={login}>Google로 로그인</button>
      {error && <p className="mt-4 text-sm text-lack" role="alert">{error}</p>}
    </div>
  );
}
