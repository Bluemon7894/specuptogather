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
export const CERT_SUGGESTIONS = [
  "전기기능사", "전자기기기능사", "승강기기능사", "정보처리기능사", "정보기기운용기능사", "컴퓨터활용능력 1급",
  "컴퓨터활용능력 2급", "워드프로세서", "네트워크관리사 2급", "리눅스마스터 2급", "SQLD", "컴퓨터응용선반기능사",
  "컴퓨터응용밀링기능사", "전산응용기계제도기능사", "용접기능사", "금형기능사", "자동차정비기능사", "지게차운전기능사",
  "위험물기능사", "화학분석기능사", "가스기능사", "에너지관리기능사", "공조냉동기계기능사", "산업안전산업기사",
  "전산응용건축제도기능사", "측량기능사", "건축도장기능사", "전산회계 1급", "전산회계 2급", "전산회계운용사 3급",
  "ERP정보관리사 2급", "컴퓨터그래픽스기능사", "웹디자인개발기능사", "한식조리기능사", "제과기능사", "제빵기능사",
  "미용사(일반)", "간호조무사", "식품가공기능사", "조경기능사", "종자기능사", "한국사능력검정시험",
];
export const matchesMajor = (fields: string[], major: string) =>
  (MAJORS[major] ?? []).some((f) => fields.includes(f));
export const label = (s: string) => s.replaceAll(".", "·");
export function daysLeft(end: string): number | null {
  if (!/^\d{8}$/.test(end)) return null;
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  const target = `${end.slice(0, 4)}-${end.slice(4, 6)}-${end.slice(6)}`;
  return Math.round((Date.parse(target) - Date.parse(today)) / 86400_000);
}
export const prettyDate = (d: string) =>
  /^\d{8}$/.test(d) ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : "공고 확인";
