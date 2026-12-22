// 공고를 낸 기관의 실제 사진. 위키미디어 공용에서 자유롭게 쓸 수 있는 것만 눈으로 확인해 골랐고, 화면 크기에 맞게 줄였다.
// 사진을 더하려면 public/orgs 에 이름.webp(가로 1920)와 이름-s.webp(가로 960)를 넣고 아래에 한 줄을 적는다.
export type OrgPhoto = { file: string; of: string; at: string; by: string; license: string; page: string };

const PHOTOS: (OrgPhoto & { orgs: string[] })[] = [
  { file: "kwater", of: "한국수자원공사 시화호 조력발전소와 방조제", at: "50% 62%", by: "Raccoon Dog", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Sihwa_Lake_seawall_from_Sihwanarae_service_area.jpg", orgs: ["한국수자원공사"] },
  { file: "kcomwel", of: "근로복지공단 대전병원", at: "50% 45%", by: "Exj", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Korea_Workers%27_Compensation_and_Welfare_Service_Daejeon_hospital_01.jpg", orgs: ["근로복지공단"] },
  { file: "gnuh", of: "경상국립대학교병원", at: "50% 40%", by: "Asfreeas", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:20191208_112551Gyeongsang_university2.jpg", orgs: ["경상국립대학교병원"] },
  { file: "knuh", of: "경북대학교병원", at: "50% 40%", by: "오종원2", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:2018_%EA%B2%BD%EB%B6%81%EB%8C%80%ED%95%99%EA%B5%90%EB%B3%91%EC%9B%90_%EC%A0%84%EA%B2%BD.jpg", orgs: ["경북대학교병원"] },
  { file: "pnuh", of: "부산대학교병원", at: "50% 45%", by: "Abasaa", license: "퍼블릭 도메인", page: "https://commons.wikimedia.org/wiki/File:Pusan_National_University_Hospital.JPG", orgs: ["부산대학교병원"] },
  { file: "cnuh", of: "전남대학교병원", at: "50% 30%", by: "대한민국역사박물관 현대사아카이브", license: "공공누리 제1유형", page: "https://commons.wikimedia.org/wiki/File:Chonnam_National_University_Hospital,_Dong-gu,_Gwangju_10.jpg", orgs: ["전남대학교병원"] },
  { file: "kwnuh", of: "강원대학교병원", at: "50% 45%", by: "Neoalpha", license: "CC0 1.0", page: "https://commons.wikimedia.org/wiki/File:Gangwon_National_University_Hospital.jpg", orgs: ["강원대학교병원"] },
  { file: "snubh", of: "분당서울대학교병원", at: "50% 50%", by: "Myminje", license: "CC0 1.0", page: "https://commons.wikimedia.org/wiki/File:(picture)_Seoul_National_University_Bundang_Hospital.jpg", orgs: ["분당서울대학교병원"] },
  { file: "ilsan", of: "국민건강보험공단 일산병원", at: "50% 22%", by: "Kth696586", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:%EC%9D%BC%EC%82%B0%EB%B3%91%EC%9B%90.jpg", orgs: ["국민건강보험공단일산병원"] },
  { file: "nmc", of: "국립중앙의료원", at: "50% 55%", by: "parkyongjoo", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:National_Medical_Center.jpg", orgs: ["국립중앙의료원"] },
  { file: "bohun", of: "한국보훈복지의료공단 본사", at: "50% 45%", by: "Aspere", license: "CC0 1.0", page: "https://commons.wikimedia.org/wiki/File:231226_%ED%95%9C%EA%B5%AD%EB%B3%B4%ED%9B%88%EB%B3%B5%EC%A7%80%EC%9D%98%EB%A3%8C%EA%B3%B5%EB%8B%A8.jpg", orgs: ["한국보훈복지의료공단"] },
  { file: "knps", of: "국립공원공단 본사", at: "50% 40%", by: "Aspere", license: "CC0 1.0", page: "https://commons.wikimedia.org/wiki/File:231226_%EA%B5%AD%EB%A6%BD%EA%B3%B5%EC%9B%90%EA%B3%B5%EB%8B%A8.jpg", orgs: ["국립공원공단"] },
  { file: "hira", of: "건강보험심사평가원 본원", at: "50% 40%", by: "Aspere", license: "CC0 1.0", page: "https://commons.wikimedia.org/wiki/File:231226_%EA%B1%B4%EA%B0%95%EB%B3%B4%ED%97%98%EC%8B%AC%EC%82%AC%ED%8F%89%EA%B0%80%EC%9B%90_%EB%B3%B8%EC%9B%901%EB%8F%99.jpg", orgs: ["건강보험심사평가원"] },
  { file: "redcross", of: "대한적십자사 원주혁신도시 사옥", at: "50% 30%", by: "최광모", license: "CC0 1.0", page: "https://commons.wikimedia.org/wiki/File:2020-04-30_09.55.38_%EC%9B%90%EC%A3%BC%ED%98%81%EC%8B%A0%EB%8F%84%EC%8B%9C_%EB%8C%80%ED%95%9C%EC%A0%81%EC%8B%AD%EC%9E%90%EC%82%AC_%EB%B3%B8%EC%82%AC.jpg", orgs: ["대한적십자사"] },
  { file: "ex", of: "한국도로공사 김천 본사", at: "50% 9%", by: "한국도로공사", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:%ED%95%9C%EA%B5%AD%EB%8F%84%EB%A1%9C%EA%B3%B5%EC%82%AC_%EA%B9%80%EC%B2%9C_%EC%82%AC%EC%98%A5.jpg", orgs: ["한국도로공사"] },
  { file: "lh", of: "한국토지주택공사 인천지역본부", at: "50% 40%", by: "Narubaru7", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:%ED%95%9C%EA%B5%AD%ED%86%A0%EC%A7%80%EC%A3%BC%ED%83%9D%EA%B3%B5%EC%82%AC(LH)_%EC%9D%B8%EC%B2%9C%EC%A7%80%EC%97%AD%EB%B3%B8%EB%B6%80_2024.jpg", orgs: ["한국토지주택공사"] },
  { file: "ibs", of: "기초과학연구원 본원", at: "50% 45%", by: "Rickinasia", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Institute_for_Basic_Science_Headquarters_complex_July_2020.jpg", orgs: ["기초과학연구원"] },
  { file: "sejong", of: "세종국책연구단지", at: "50% 45%", by: "Minseong Kim", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Sejong_National_Research_Complex.jpg", orgs: ["한국환경연구원", "대외경제정책연구원", "한국직업능력연구원", "한국청소년정책연구원"] },
  { file: "koagi", of: "한국수목원정원관리원 국립세종수목원", at: "50% 40%", by: "파란색 하늘", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:%EA%B5%AD%EB%A6%BD%EC%84%B8%EC%A2%85%EC%88%98%EB%AA%A9%EC%9B%901.jpg", orgs: ["한국수목원정원관리원"] },
  { file: "komsco", of: "한국조폐공사 정문", at: "50% 55%", by: "Trainholic", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:KOMSCO_2019.jpg", orgs: ["한국조폐공사"] },
  { file: "kopo", of: "한국폴리텍대학 대전캠퍼스", at: "50% 45%", by: "Exj", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Korea_Polytechnic_IV_Daejeon_06.jpg", orgs: ["한국폴리텍", "한국폴리텍대학"] },
  { file: "kangwonland", of: "강원랜드", at: "50% 40%", by: "Laserland", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Kangwon_Land_Resort_and_Magical_Box.jpg", orgs: ["강원랜드"] },
  { file: "ksure", of: "한국무역보험공사", at: "50% 30%", by: "밥풀떼기", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Korea_Trade_Insurance_Corporation_Building.jpg", orgs: ["한국무역보험공사"] },
  { file: "sac", of: "예술의전당", at: "50% 45%", by: "Piotrus", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:Seoul_Arts_Center_20.JPG", orgs: ["예술의전당"] },
  { file: "warmemorial", of: "전쟁기념사업회 전쟁기념관", at: "50% 45%", by: "Adbar", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:War_Memorial_of_Korea_main_building.JPG", orgs: ["전쟁기념사업회"] },
  { file: "aks", of: "한국학중앙연구원", at: "50% 55%", by: "최광모", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:2015%EB%85%84_1%EC%9B%94_8%EC%9D%BC_%ED%95%9C%EA%B5%AD%ED%95%99%EC%A4%91%EC%95%99%EC%97%B0%EA%B5%AC%EC%9B%9077.jpg", orgs: ["한국학중앙연구원"] },
  { file: "bpa", of: "부산항 컨테이너 부두", at: "50% 55%", by: "Martin Pueschel", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:Korea_busan_pusan_harbour_cargo_container_terminal.JPG", orgs: ["부산항만공사"] },
];

// "(주)", "재단법인"처럼 이름 앞뒤에 붙는 말은 빼고 견준다. 비슷한 이름의 다른 기관 사진이 나오지 않게 똑같을 때만 쓴다.
const plain = (org: string) => org.replace(/\(주\)|\(재\)|㈜|주식회사|재단법인|학교법인|\s/g, "");
export function orgPhoto({ org }: { org: string }): OrgPhoto | undefined {
  const name = plain(org);
  return PHOTOS.find((p) => p.orgs.includes(name));
}
