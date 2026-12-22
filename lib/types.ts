import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);

export const ProfileSchema = z.object({
  schoolType: text(30),
  major: text(30),
  grade: text(20),
  regions: z.array(text(10)).max(17),
  certificates: z.array(text(60)).max(30),
  skills: z.array(text(60)).max(30),
  experiences: z
    .array(z.object({ title: text(100), period: text(50), description: text(1000) }))
    .max(10),
  strengths: text(1000),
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
};

export const isProfileReady = (p: Profile | null): p is Profile =>
  !!p && !!p.major && (p.certificates.length > 0 || p.skills.length > 0 || p.experiences.length > 0);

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
export const HelpSchema = z.object({ action: z.enum(["ideas", "write", "polish", "check", "ask"]), section: z.string().max(60), text: z.string().max(3000), note: z.string().max(300) });
export type Help = z.infer<typeof HelpSchema>;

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
