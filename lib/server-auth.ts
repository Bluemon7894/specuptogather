import "server-only";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { firebaseConfig } from "./firebase-config";

export const DAILY_LIMIT = 200; // firestore.rules 의 숫자와 같아야 한다.
const project = firebaseConfig.projectId;
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export class HttpError extends Error {
  constructor(public status: number, message: string, public detail?: string) {
    super(message);
  }
}

export async function requireUser(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new HttpError(401, "로그인이 필요해요.");
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: `https://securetoken.google.com/${project}`,
      audience: project,
      algorithms: ["RS256"],
    });
    if (!payload.sub) throw new Error("no sub");
    return { uid: payload.sub, email: typeof payload.email === "string" ? payload.email : "", token };
  } catch {
    throw new HttpError(401, "로그인이 만료됐어요. 다시 로그인해 주세요.");
  }
}

// 사용자의 토큰으로 Firestore 횟수를 1 올린다. 보안 규칙이 +1 증가와 상한만 허용하므로
// 사용자가 직접 횟수를 되돌릴 수 없다. 확인에 실패하면 AI를 호출하지 않는다.
export async function consumeQuota({ uid, token }: { uid: string; token: string }) {
  const day = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  const url = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/usage/${uid}/days/${day}`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const unavailable = new HttpError(503, "사용 횟수를 확인하지 못했어요. Firestore와 보안 규칙 설정을 확인해 주세요.");

  const current = await fetch(url, { headers, cache: "no-store" });
  if (!current.ok && current.status !== 404) throw unavailable;
  const doc = current.ok ? await current.json() : null;
  const count = Number(doc?.fields?.count?.integerValue ?? 0);
  if (count >= DAILY_LIMIT) throw new HttpError(429, `오늘 AI 사용 횟수(${DAILY_LIMIT}회)를 모두 썼어요. 내일 다시 이용해 주세요.`);

  const guard = doc
    ? `currentDocument.updateTime=${encodeURIComponent(doc.updateTime)}`
    : "currentDocument.exists=false";
  const saved = await fetch(`${url}?${guard}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ fields: { count: { integerValue: String(count + 1) } } }),
  });
  if (saved.status === 409 || saved.status === 400) throw new HttpError(409, "요청이 겹쳤어요. 잠시 후 다시 눌러 주세요.");
  if (!saved.ok) throw unavailable;
}
