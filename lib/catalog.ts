import { CERTIFICATES } from "./certificates.ts";

// 전공 계열 → 공공기관 채용 API의 NCS 직무 분류명
export const MAJORS: Record<string, string[]> = {
  "기계·금형": ["기계", "재료"],
  "전기·전자": ["전기.전자"],
  "소프트웨어·IT": ["정보통신"],
  "건설·건축": ["건설"],
  "화학·바이오": ["화학", "식품가공", "환경.에너지.안전"],
  "경영·회계·사무": ["경영.회계.사무", "사업관리", "금융.보험"],
  "디자인·미디어": ["문화.예술.디자인.방송"],
  "조리·제과": ["음식서비스", "식품가공"],
  "보건·복지": ["보건.의료", "사회복지.종교"],
  "미용·관광": ["이용.숙박.여행.오락.스포츠"],
  "자동차·운송": ["운전.운송", "기계"],
  "농림·수산": ["농림어업"],
};
export const MAJOR_NAMES = Object.keys(MAJORS);
export const REGIONS = [
  "서울", "경기", "인천", "강원", "대전", "세종", "충북", "충남", "광주",
  "전북", "전남", "대구", "경북", "부산", "울산", "경남", "제주",
];
const plain = (s: string) => s.replace(/[\s()·.]/g, "").toLowerCase();
const FIELDS = new Map(CERTIFICATES.flatMap(([fields, names]) => names.split(",").map((n) => [plain(n), fields ? fields.split("|") : []] as const)));
// 목록에 있는 자격증이면 쓰이는 분야를, 모르는 자격증이면 undefined를 돌려준다. 급수는 달라도 같은 자격증으로 본다.
export const certificateFields = (name: string) => {
  const key = plain(name), bare = key.replace(/(특|\d)급$/, "");
  return FIELDS.get(key) ?? FIELDS.get(bare) ?? [...FIELDS].find(([k]) => k.replace(/(특|\d)급$/, "") === bare)?.[1];
};
// 줄여 부르는 이름으로도 찾는다.
const SHORT: Record<string, string> = { 컴활: "컴퓨터활용능력", 정처기: "정보처리", 한능검: "한국사능력검정", 전산응용캐드: "전산응용", 캐드: "cad|캐드", 운전면허증: "운전면허", 토익스: "토익스피킹" };
const LEVELS = [/기능사/, /산업기사/, /급|기사$/, /./];
const CERTS = CERTIFICATES.flatMap(([, names]) => names.split(",")).map((name) => ({ name, key: plain(name), level: LEVELS.findIndex((l) => l.test(name)) }));
// 친 글자로 시작하는 것, 그다음 기능사, 산업기사 순서로 보여 준다.
export function findCertificates(text: string, except: string[] = []) {
  const word = plain(text), words = (SHORT[word] ?? word).split("|");
  if (!word) return [];
  return CERTS.filter((c) => words.some((w) => c.key.includes(w)) && !except.includes(c.name))
    .sort((a, b) => Number(!words.some((w) => a.key.startsWith(w))) - Number(!words.some((w) => b.key.startsWith(w))) || a.level - b.level || a.name.length - b.name.length)
    .map((c) => c.name);
}
// 글에 나오는 자격증을 찾는다. "전기공사기능사"를 "공사기능사"로 잘못 읽지 않게 긴 이름부터 지워 가며 본다.
const LONGEST = [...CERTS].sort((a, b) => b.key.length - a.key.length);
export function certificatesIn(text: string) {
  let left = text.split("\n").map(plain).join("\n");
  return LONGEST.filter((c) => { if (c.key.length < 4 || !left.includes(c.key)) return false; left = left.replaceAll(c.key, "\n"); return true; }).map((c) => c.name);
}
export const matchesMajor = (fields: string[], major: string) =>
  (MAJORS[major] ?? []).some((f) => fields.includes(f));
export const label = (s: string) => s.replaceAll(".", "·");
export function dateStamp(value: string): number | null {
  if (!/^\d{8}$/.test(value)) return null;
  const date = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6)}`;
  const stamp = Date.parse(date);
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === date ? stamp : null;
}
// 한국의 오늘 날짜를 자정(UTC)으로 맞춰 공고의 YYYYMMDD와 비교한다.
export function todayStamp(now = Date.now()) {
  const day = 86_400_000;
  return Math.floor((now + 9 * 3_600_000) / day) * day;
}
export function daysLeft(end: string, today = todayStamp()): number | null {
  const target = dateStamp(end);
  if (target === null) return null;
  return (target - today) / 86_400_000;
}
export const prettyDate = (d: string) =>
  dateStamp(d) !== null ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : "공고 확인";
