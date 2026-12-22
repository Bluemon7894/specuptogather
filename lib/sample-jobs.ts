import type { JobDetail } from "./types";
import { todayStamp } from "./catalog.ts";

// 날짜가 서버를 시작한 날에 고정되지 않도록 요청마다 한국 날짜를 기준으로 만든다.
export function sampleJobs(today = todayStamp()): JobDetail[] {
  const ymd = (days: number) => new Date(today + days * 86_400_000).toISOString().slice(0, 10).replaceAll("-", "");
  const base = { hireTypes: ["정규직"], education: ["고졸"], career: "신입", start: ymd(-3), url: "" };

  return [
    {
      ...base, id: "sample-1", org: "(예시) 한빛에너지공단", title: "전기 분야 고졸 신입직원 채용",
      fields: ["전기.전자"], regions: ["경기", "충남"], headcount: 6, end: ymd(9),
      qualification: "○ 최종학력이 고등학교 졸업(예정)인 자\n○ 전기기능사 자격 보유자\n○ 교대근무가 가능한 자",
      preference: "○ 승강기기능사, 산업안전 관련 자격 보유자\n○ 전기설비 현장실습 경험자",
      process: "서류전형 → 필기전형(NCS 직업기초능력) → 면접전형",
    },
    {
      ...base, id: "sample-2", org: "(예시) 미래정보원", title: "정보시스템 운영 고졸 채용형 인턴",
      hireTypes: ["청년인턴(채용형)"], fields: ["정보통신"], regions: ["서울"], headcount: 3, end: ymd(4),
      qualification: "○ 고등학교 졸업(예정)자\n○ 정보처리기능사 또는 이에 준하는 역량 보유자\n○ 서버·네트워크 기초 지식",
      preference: "○ 웹 서비스 개발 프로젝트 경험\n○ 리눅스마스터, 네트워크관리사 자격 보유자",
      process: "서류전형 → 실기 과제 → 면접전형",
    },
    {
      ...base, id: "sample-3", org: "(예시) 나라행정지원센터", title: "일반사무 신입직원 채용",
      education: ["학력무관"], fields: ["경영.회계.사무"], regions: ["대전", "세종"], headcount: 4, end: ymd(15),
      qualification: "○ 학력 제한 없음\n○ 문서 작성 및 스프레드시트 활용 가능자",
      preference: "○ 컴퓨터활용능력 1급, 전산회계 1급 보유자",
      process: "서류전형 → 필기전형 → 면접전형",
    },
    {
      ...base, id: "sample-4", org: "(예시) 푸른교통공사", title: "차량 정비 분야 고졸 제한경쟁 채용",
      fields: ["기계", "운전.운송"], regions: ["부산"], headcount: 8, end: ymd(1),
      qualification: "○ 고등학교 졸업(예정)자\n○ 기계 또는 자동차 분야 기능사 이상 자격 보유자",
      preference: "○ 용접기능사 보유자\n○ 기능경기대회 입상자",
      process: "서류전형 → 필기전형 → 실기전형 → 면접전형",
    },
  ];
}
