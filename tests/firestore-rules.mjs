// 하루 AI 사용 횟수를 이용자가 건너뛰거나 되돌릴 수 없는지 에뮬레이터에서 확인한다. 실행: npm run test:rules
const base = 'http://127.0.0.1:8080/v1/projects/specuptogather/databases/(default)/documents/usage';
const e = o => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
const tok = uid => `${e({ alg: 'none', typ: 'JWT' })}.${e({ iss: 'https://securetoken.google.com/specuptogather', aud: 'specuptogather', sub: uid, user_id: uid, iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: 'password', identities: {} } })}.`;
const put = async (day, n, t) => (await fetch(`${base}/u1/days/${day}`, { method: 'PATCH', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { count: { integerValue: String(n) } } }) })).status;
const me = tok('u1'); let bad = 0; const ok = (n, got, want) => { if (got !== want) bad++; console.log(got === want ? 'OK  ' : 'FAIL', n, got); };
ok('first use', await put('a', 1, me), 200); ok('start at 5', await put('b', 5, me), 403);
await put('c', 40, 'owner'); ok('40 -> 41', await put('c', 41, me), 200); ok('41 -> 43', await put('c', 43, me), 403); ok('41 -> 0', await put('c', 0, me), 403); ok('other user', await put('c', 42, tok('u2')), 403);
await put('d', 199, 'owner'); ok('199 -> 200', await put('d', 200, me), 200); ok('200 -> 201', await put('d', 201, me), 403);

// 계정별 스펙과 자소서는 소유자에게만 열려 있어야 한다.
async function request(path, method, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const body = method === "PATCH" ? JSON.stringify({ fields: { title: { stringValue: "테스트" } } }) : undefined;
  const url = new URL(`users/u1${path}`, base);
  return (await fetch(url, { method, headers, body })).status;
}
for (const [name, path] of [["profile", ""], ["document", "/documents/sample-1"]]) {
  ok(`${name} owner write`, await request(path, "PATCH", me), 200);
  ok(`${name} owner read`, await request(path, "GET", me), 200);
  ok(`${name} anonymous read`, await request(path, "GET"), 403);
  ok(`${name} other read`, await request(path, "GET", tok("u2")), 403);
  ok(`${name} other write`, await request(path, "PATCH", tok("u2")), 403);
  ok(`${name} other delete`, await request(path, "DELETE", tok("u2")), 403);
}
process.exitCode = bad ? 1 : 0;
