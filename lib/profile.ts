import type { RecordRead } from "./record";
import type { Profile } from "./types";

export function mergeTags(values: string[], text: string, suggestion?: string) {
  const parts = text.split(",");
  if (suggestion) parts[parts.length - 1] = suggestion;
  return [...new Set([...values, ...parts.map((part) => part.trim()).filter(Boolean)])];
}

export function tagError(tags: string[]) {
  if (tags.length > 30) return "최대 30개까지 추가할 수 있어요.";
  if (tags.some((tag) => tag.length > 60)) return "한 항목을 60자 이내로 줄여 주세요.";
  return "";
}

type Drafts = { certificates: string; skills: string };
export type ProfileIssue = { field: string; message: string };

// 완전히 빈 줄만 제외한다. 일부를 적었다면 해당 칸을 알려 주고 고칠 때까지 보존한다.
export function prepareProfile(form: Profile, drafts: Drafts): ProfileIssue | Profile {
  if (!form.major) return { field: "major", message: "전공 계열을 골라 주세요." };
  const certificates = mergeTags(form.certificates, drafts.certificates);
  const skills = mergeTags(form.skills, drafts.skills);
  for (const [field, tags] of Object.entries({ certificates, skills })) {
    const message = tagError(tags);
    if (message) return { field, message };
  }

  const experience = form.experiences.findIndex((x) => !x.title.trim() && (x.period.trim() || x.description.trim()));
  if (experience >= 0) return { field: `experience-${experience}`, message: "활동 이름을 적어 주세요." };
  const award = form.awards.findIndex((x) => !x.title.trim() && (x.date.trim() || x.description.trim()));
  if (award >= 0) return { field: `award-${award}`, message: "상 이름을 적어 주세요." };
  return {
    ...form,
    certificates,
    skills,
    experiences: form.experiences.filter((x) => x.title.trim()),
    awards: form.awards.filter((x) => x.title.trim()),
  };
}

export function mergeRecord(form: Profile, read: RecordRead) {
  const awards = form.awards.filter((a) => a.title.trim() || a.date.trim() || a.description.trim());
  for (const item of read.awards) {
    if (!awards.some((a) => a.title.trim() === item.title && a.date.trim() === item.date)) {
      awards.push({ ...item, description: "" });
    }
  }
  const certificates = [...new Set([...form.certificates, ...read.certificates])];
  const record = {
    subjects: read.record.subjects || form.record.subjects,
    activities: read.record.activities || form.record.activities,
    career: read.record.career || form.record.career,
    opinion: read.record.opinion || form.record.opinion,
  };
  return {
    profile: { ...form, record, awards: awards.slice(0, 15), certificates: certificates.slice(0, 30) },
    skippedAwards: awards.slice(15).map((a) => a.title),
    skippedCertificates: certificates.slice(30),
  };
}
