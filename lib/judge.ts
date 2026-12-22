import type { Analysis, Pick, Profile } from "./types";

/* 냉정한 평가 기준. AI가 점수를 후하게 주더라도 여기서 정한 상한을 넘지 못한다. */

// 어느 직무에나 붙는 자격증은 기술직에서 직무 자격증으로 치지 않는다.
const GENERAL = /컴퓨터활용|워드프로세서|한국사|ITQ|GTQ|MOS|운전면허|한자|토익|TOEIC/i;
const OFFICE = ["경영·회계·사무", "소프트웨어·IT", "디자인·미디어"];
const same = (a: string, b: string) => a.replace(/\s/g, "") === b.replace(/\s/g, "");

// 학생이 실제로 적은 것만 인정한다. AI가 없는 자격증을 있다고 해도 걸러진다.
export const held = (names: string[], profile: Profile) =>
  profile.certificates.filter((c) => names.some((n) => same(n, c)) && (OFFICE.includes(profile.major) || !GENERAL.test(c)));
export const jobCertificates = (profile: Profile) => held(profile.certificates, profile);

export type Verdict = NonNullable<Analysis["verdict"]>;
type Raw = Omit<Analysis, "verdict" | "limits"> & { relatedCertificates: string[]; relatedExperiences: string[] };

export function judge({ relatedCertificates, relatedExperiences, ...a }: Raw, profile: Profile): Analysis {
  const must = a.requirements.filter((r) => r.kind === "필수"), count = (s: string) => must.filter((r) => r.status === s).length;
  const certs = held(relatedCertificates, profile).length;
  const worked = profile.experiences.some((x) => relatedExperiences.some((n) => same(n, x.title)));
  const caps: [boolean, number, string][] = [
    [count("부족") >= 2, 20, `필수 조건 ${count("부족")}개를 채우지 못했어요.`],
    [count("부족") === 1, 35, "필수 조건 하나를 채우지 못했어요. 이대로면 서류에서 떨어질 수 있어요."],
    [!certs && !worked, 20, "이 일과 이어지는 자격증도 경험도 없어요."],
    [!certs && worked, 40, "이 일과 이어지는 자격증이 없어요. 자격증을 가진 지원자에게 밀려요."],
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

type RawPick = { jobId: string; must: "충족" | "확인 필요" | "부족"; certificate: string; reason: string; gap: string; check: string };
// 추천할 수 있는 공고만 남긴다. 필수 조건이 부족하거나, 직무 자격증 없이 정규직에 지원하게 되는 공고는 뺀다.
export function choose(found: RawPick[], jobs: { id: string; hireTypes: string[] }[], profile: Profile): Pick["picks"] {
  if (!jobCertificates(profile).length) return [];
  return found.filter((p, i, all) => all.findIndex((x) => x.jobId === p.jobId) === i).flatMap(({ must, certificate, ...p }) => {
    const job = jobs.find((j) => j.id === p.jobId), cert = held([certificate], profile).length > 0;
    if (!job || must === "부족" || (!cert && job.hireTypes.some((h) => /정규|무기/.test(h) && !/비정규/.test(h)))) return [];
    return [{ ...p, fit: must === "충족" && cert ? "잘 맞아요" as const : "도전해 볼 만해요" as const }];
  }).slice(0, 4);
}
