import { certificateFields, MAJORS } from "./catalog";
import type { Analysis, Pick, Profile } from "./types";

/* 냉정한 평가 기준. AI가 점수를 후하게 주더라도 여기서 정한 상한을 넘지 못한다. */

// 어느 직무에나 붙는 자격증은 기술직에서 직무 자격증으로 치지 않는다.
const GENERAL = /컴퓨터활용|워드프로세서|한국사|ITQ|GTQ|MOS|운전면허|한자|토익|TOEIC/i;
const OFFICE = ["경영.회계.사무", "정보통신", "문화.예술.디자인.방송", "사업관리", "금융.보험"];
const same = (a: string, b: string) => a.replace(/\s/g, "") === b.replace(/\s/g, "");

type Post = { fields: string[]; qualification: string; preference: string };

// 학생이 실제로 적었고, 이 분야에 쓰이는 자격증만 인정한다. AI가 관련 있다고 해도 분야가 다르면 걸러진다.
export const held = (names: string[], profile: Profile, fields: string[]) => {
  const office = fields.some((f) => OFFICE.includes(f));
  return profile.certificates.filter((c) => {
    if (!names.some((n) => same(n, c)) || !fields.length) return false;
    const known = certificateFields(c);
    return known ? fields.includes("연구") && known.length > 0 || known.some((f) => fields.includes(f)) : office || !GENERAL.test(c);
  });
};
export const jobCertificates = (profile: Profile) => held(profile.certificates, profile, MAJORS[profile.major] ?? []);
const experienced = (names: string[], profile: Profile) => profile.experiences.some((x) => x.title && names.some((n) => same(n, x.title)));
// AI가 놓쳐도 공고에 기술 자격 이름이 나오면 자격증을 보는 공고로 친다.
const asks = (said: boolean, post: Post) => said || /기능사|산업기사|기술사|자격증/.test(post.qualification + post.preference);

export type Verdict = NonNullable<Analysis["verdict"]>;
type Raw = Omit<Analysis, "verdict" | "limits"> & { relatedCertificates: string[]; relatedExperiences: string[]; certificateAsked: boolean };

export function judge({ relatedCertificates, relatedExperiences, certificateAsked, ...a }: Raw, profile: Profile, post: Post): Analysis {
  const must = a.requirements.filter((r) => r.kind === "필수"), count = (s: string) => must.filter((r) => r.status === s).length;
  const certs = held(relatedCertificates, profile, post.fields).length, worked = experienced(relatedExperiences, profile), asked = asks(certificateAsked, post);
  const caps: [boolean, number, string][] = [
    [count("부족") >= 2, 20, `필수 조건 ${count("부족")}개를 채우지 못했어요.`],
    [count("부족") === 1, 35, "필수 조건 하나를 채우지 못했어요. 이대로면 서류에서 떨어질 수 있어요."],
    [!certs && !worked, 20, "이 일과 이어지는 자격증도 경험도 없어요."],
    [!certs && worked && asked, 40, "이 일과 이어지는 자격증이 없어요. 자격증을 가진 지원자에게 밀려요."],
    [!certs && worked && !asked, 60, "자격증을 보는 공고는 아니지만, 관련 자격증이 없어 경험만으로 평가받아요."],
    [!!certs && !worked, 55, "이 일과 이어지는 실습이나 프로젝트 경험이 없어요."],
    [count("일부 충족") > 0, 65, "필수 조건 가운데 일부만 채운 것이 있어요."],
    [count("확인 필요") >= 2, 70, `스펙에 적혀 있지 않아 확인해야 할 필수 조건이 ${count("확인 필요")}개예요.`],
    [count("확인 필요") === 1, 80, "스펙에 적혀 있지 않아 확인해야 할 필수 조건이 하나 있어요."],
  ];
  const hit = caps.filter(([on]) => on);
  const score = Math.min(Math.max(0, Math.min(100, Math.round(a.score))), ...hit.map(([, cap]) => cap));
  const verdict: Verdict = score >= 70 ? "지원해 볼 만해요" : score >= 45 ? "보완이 먼저예요" : "지금은 어려워요";
  return { ...a, score, verdict, limits: hit.map(([, , why]) => why) };
}

type RawPick = { jobId: string; related: boolean; must: "충족" | "확인 필요" | "부족"; certificate: string; certificateAsked: boolean; experience: string; reason: string; gap: string; check: string };
// AI의 평가를 받아 추천할 공고를 정한다. 같은 스펙이면 같은 답이 나오도록, 자격증이 맞는지와 보여 주는 순서는 AI에게 맡기지 않는다.
export function choose(found: RawPick[], jobs: (Post & { jobId: string; hireTypes: string[] })[], profile: Profile): Pick["picks"] {
  const listed = profile.certificates.filter((c) => certificateFields(c));
  return jobs.flatMap((job) => {
    const p = found.find((x) => x.jobId === job.jobId);
    if (!p || !p.related || p.must === "부족") return [];
    // AI가 지원할 수 없다고 잘라 말해 놓고 필수 조건은 괜찮다고 하는, 앞뒤가 안 맞는 답도 뺀다. "~면 지원할 수 없어요"처럼 조건이 붙은 말은 그대로 둔다.
    if (/지원이 불가|지원할 수 없/.test(p.gap) && !/(면|경우|수도|때)[ ,]/.test(p.gap)) return [];
    const cert = held([...listed, p.certificate], profile, job.fields).length > 0, regular = job.hireTypes.some((h) => /정규|무기/.test(h) && !/비정규/.test(h));
    // 분야에 맞는 자격증이 없으면, 자격증을 보지 않는 인턴·계약직이고 이어지는 경험이 있을 때만 남긴다.
    if (!cert && (regular || asks(p.certificateAsked, job) || !experienced([p.experience], profile))) return [];
    // 병역은 스펙에 적는 칸이 없으니, 공고에 병역 조건이 있으면 반드시 확인하라고 말한다.
    const army = /병역|군필/.test(job.qualification), known = p.must === "충족" && !army;
    const check = army && !/병역|군필/.test(p.check) ? `병역을 마쳤거나 면제인 사람만 지원할 수 있는지 먼저 확인하세요. ${p.check}` : p.check;
    return [{ jobId: p.jobId, reason: p.reason, gap: p.gap, check, fit: known && cert ? "잘 맞아요" as const : "도전해 볼 만해요" as const }];
  }).sort((a, b) => Number(b.fit === "잘 맞아요") - Number(a.fit === "잘 맞아요")).slice(0, 4);
}
