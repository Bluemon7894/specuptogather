import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);

// 생기부를 붙여 넣다 보면 딸려 오는 번호는 저장하기 전에, 그리고 AI에게 보내기 전에 지운다.
export const scrub = (s: string) => s
  .replace(/(?<!\d)\d{6}[ \t]*[-–]?[ \t]*[1-8]\d{6}(?!\d)/g, "(번호 지움)")
  .replace(/01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/g, "(번호 지움)")
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (email) => email.length < 8 ? "(이메일)" : "(이메일 지움)");
const clean = (max: number) => text(max).transform(scrub);
export const RECORD_PARTS = { subjects: "교과 세특", activities: "동아리·봉사·자율", career: "진로 활동", opinion: "행동 특성" } as const;
export type RecordPart = keyof typeof RECORD_PARTS;
const emptyRecord = { subjects: "", activities: "", career: "", opinion: "" };

export const ProfileSchema = z.object({
  schoolType: text(30),
  major: text(30),
  grade: text(20),
  regions: z.array(text(10)).max(17),
  certificates: z.array(clean(60)).max(30),
  skills: z.array(clean(60)).max(30),
  experiences: z
    .array(z.object({ title: clean(100), period: clean(50), description: clean(1000) }))
    .max(10),
  strengths: clean(1000),
  // 나중에 더한 칸이라, 이 칸 없이 저장된 스펙도 그대로 열리게 기본값을 둔다.
  awards: z.array(z.object({ title: clean(100), date: clean(30), description: clean(500) })).max(15).default([]),
  record: z.object({ subjects: clean(8000), activities: clean(3000), career: clean(3000), opinion: clean(2000) }).default(emptyRecord),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const emptyProfile: Profile = {
  schoolType: "특성화고",
  major: "",
  grade: "3학년",
  regions: [],
  certificates: [],
  skills: [],
  experiences: [],
  strengths: "",
  awards: [],
  record: emptyRecord,
};
export const hasRecord = (p: Profile) => Object.values(p.record).some((v) => v.trim());

export const isProfileReady = (p: Profile | null): p is Profile =>
  !!p && !!p.major && (p.certificates.length > 0 || p.skills.length > 0 || p.experiences.length > 0 || p.awards.length > 0 || hasRecord(p));

export type Job = {
  id: string;
  title: string;
  org: string;
  fields: string[];
  hireTypes: string[];
  regions: string[];
  education: string[];
  career: string;
  headcount: number | null;
  start: string;
  end: string;
};
export type JobDetail = Job & {
  qualification: string;
  preference: string;
  process: string;
  url: string;
};
export type JobSource = "live" | "sample";
export type JobsResponse = { source: JobSource; notice?: string; total: number; jobs: Job[] };

export const AnalysisSchema = z.object({
  score: z.number().describe("0부터 100 사이 정수"),
  summary: z.string(),
  requirements: z.array(
    z.object({
      name: z.string(),
      kind: z.enum(["필수", "우대"]),
      status: z.enum(["충족", "일부 충족", "부족", "확인 필요"]),
      reason: z.string(),
    }),
  ),
  strengths: z.array(z.string()),
  actions: z.array(z.object({ title: z.string(), detail: z.string(), when: z.string() })),
  // 아래 둘은 AI가 아니라 lib/judge.ts의 기준으로 정한다.
  verdict: z.enum(["지원해 볼 만해요", "보완이 먼저예요", "지금은 어려워요"]).optional(),
  limits: z.array(z.string()).optional(),
});
export type Analysis = z.infer<typeof AnalysisSchema>;

export const InterviewSchema = z.object({
  questions: z.array(z.object({ question: z.string(), why: z.string(), tip: z.string() })),
});
export type Interview = z.infer<typeof InterviewSchema>;

export const PickSchema = z.object({
  summary: z.string(),
  picks: z.array(z.object({ jobId: z.string(), fit: z.enum(["잘 맞아요", "도전해 볼 만해요"]), reason: z.string(), gap: z.string().optional(), check: z.string() })),
  first: z.array(z.object({ title: z.string(), detail: z.string() })).optional(),
});
export type Pick = z.infer<typeof PickSchema>;

export const AssistSchema = z.object({ message: z.string(), points: z.array(z.string()), suggestion: z.string() });
export type Assist = z.infer<typeof AssistSchema>;
export const HELP_TEXT_MAX = 3000;
export const HelpSchema = z.object({
  action: z.enum(["ideas", "write", "polish", "check", "ask"]),
  section: clean(60),
  text: clean(HELP_TEXT_MAX),
  note: clean(300),
});
export type Help = z.infer<typeof HelpSchema>;

// 스캔한 생기부를 AI가 읽은 결과
export const ScanSchema = z.object({
  isRecord: z.boolean(),
  subjects: z.array(z.string()), activities: z.array(z.string()), career: z.array(z.string()), opinion: z.array(z.string()),
  awards: z.array(z.object({ title: z.string(), date: z.string() })),
  certificates: z.array(z.string()),
});

export type SavedDoc = {
  jobId: string;
  jobTitle: string;
  org: string;
  analysis?: Analysis;
  letter?: string;
  interview?: Interview;
  end?: string;
  applied?: boolean;
  updatedAt?: number;
};
