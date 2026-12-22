"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { tilting } from "./tilt";
import { CERT_SUGGESTIONS, MAJOR_NAMES, REGIONS } from "@/lib/catalog";
import { emptyProfile, type Profile } from "@/lib/types";

// 쉼표로 여러 개를 적어도 되고, 중복은 한 번만 남긴다.
const mergeTags = (values: string[], text: string) =>
  [...new Set([...values, ...text.split(",").map((s) => s.trim().slice(0, 60)).filter(Boolean)])].slice(0, 30);

export function ProfileForm() {
  const { profile, saveProfile } = useAuth();
  const [form, setForm] = useState<Profile>(profile ?? emptyProfile);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [drafts, setDrafts] = useState({ certificates: "", skills: "" });
  useEffect(() => { if (profile) setForm(profile); }, [profile]);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => { setForm((f) => ({ ...f, [k]: v })); setState("idle"); };
  const setExp = (i: number, patch: Partial<Profile["experiences"][number]>) =>
    set("experiences", form.experiences.map((e, n) => (n === i ? { ...e, ...patch } : e)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("saving");
    try {
      // Enter를 누르지 않고 입력칸에 남겨 둔 내용도 함께 저장한다.
      await saveProfile({ ...form, certificates: mergeTags(form.certificates, drafts.certificates), skills: mergeTags(form.skills, drafts.skills), experiences: form.experiences.filter((x) => x.title.trim() || x.description.trim()) });
      setDrafts({ certificates: "", skills: "" });
      setState("saved");
    } catch { setState("error"); }
  }

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_21rem]">
    <form onSubmit={submit} className="min-w-0">
      <h1 className="rise display text-[clamp(2.2rem,5.2vw,4.2rem)]">내 스펙</h1>
      <p className="mt-2 text-soft">AI 분석을 누르면 여기 적은 내용이 Claude로 전송돼요. 이름, 연락처, 주민등록번호는 적지 마세요.</p>
      <section className="card rise mt-8 space-y-6 p-6" style={{ "--i": 2 } as React.CSSProperties}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Pick name="학교 유형" value={form.schoolType} onChange={(v) => set("schoolType", v)} options={["특성화고", "마이스터고", "일반고 직업반"]} />
          <Pick name="전공 계열" value={form.major} onChange={(v) => set("major", v)} options={MAJOR_NAMES} placeholder="선택해 주세요" required />
          <Pick name="학년" value={form.grade} onChange={(v) => set("grade", v)} options={["1학년", "2학년", "3학년", "졸업"]} />
        </div>
        <fieldset>
          <legend className="text-sm font-semibold">희망 근무 지역</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {REGIONS.map((r) => { const on = form.regions.includes(r); return (
              <button key={r} type="button" aria-pressed={on} onClick={() => set("regions", on ? form.regions.filter((x) => x !== r) : [...form.regions, r])}
                className={`min-h-11 rounded-lg border px-3.5 ${on ? "border-cobalt bg-cobalt font-bold text-white" : "border-line bg-white"}`}>{r}</button>); })}
          </div>
        </fieldset>
        <Tags name="자격증" hint="예: 전기기능사" values={form.certificates} onChange={(v) => set("certificates", v)} text={drafts.certificates} setText={(t) => { setDrafts((d) => ({ ...d, certificates: t })); setState("idle"); }} suggestions={CERT_SUGGESTIONS} />
        <Tags name="다룰 수 있는 기술·장비" hint="예: AutoCAD, 납땜, Python" values={form.skills} onChange={(v) => set("skills", v)} text={drafts.skills} setText={(t) => { setDrafts((d) => ({ ...d, skills: t })); setState("idle"); }} />
      </section>
      <section className="card mt-5 p-6">
        <h2 className="text-lg font-bold">실습·프로젝트·활동 경험</h2>
        <p className="text-soft">맡은 일, 어려웠던 점, 결과를 적을수록 자소서가 구체적이에요.</p>
        <div className="mt-4 space-y-6">
          {form.experiences.map((x, i) => (
            <div key={i} className="space-y-3 border-t border-line pt-5">
              <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                <label><span className="mb-1 block text-sm font-semibold">활동 이름</span><input className="field" maxLength={100} value={x.title} onChange={(e) => setExp(i, { title: e.target.value })} placeholder="예: 스마트 조명 제작 프로젝트" /></label>
                <label><span className="mb-1 block text-sm font-semibold">기간</span><input className="field" maxLength={50} value={x.period} onChange={(e) => setExp(i, { period: e.target.value })} placeholder="예: 2026년 3~6월" /></label>
              </div>
              <label className="block"><span className="mb-1 block text-sm font-semibold">내가 한 일과 결과</span><textarea className="field" rows={4} maxLength={1000} value={x.description} onChange={(e) => setExp(i, { description: e.target.value })} /></label>
              <button type="button" className="min-h-11 text-sm text-lack" onClick={() => set("experiences", form.experiences.filter((_, n) => n !== i))}>이 경험 삭제</button>
            </div>
          ))}
        </div>
        {form.experiences.length < 10 && <button type="button" className="btn btn-line btn-sm mt-4" onClick={() => set("experiences", [...form.experiences, { title: "", period: "", description: "" }])}>경험 추가</button>}
      </section>
      <section className="card mt-5 p-6">
        <label><span className="block text-lg font-bold">나의 강점과 일하는 방식</span><textarea className="field mt-3" rows={3} maxLength={1000} value={form.strengths} onChange={(e) => set("strengths", e.target.value)} placeholder="예: 작업 전에 순서를 적어 두고 확인하는 편이에요." /></label>
      </section>
      <div className="card sticky bottom-3 mt-5 flex flex-wrap items-center gap-4 p-3">
        <button className="btn" disabled={state === "saving"}>{state === "saving" ? "저장하는 중" : "스펙 저장하기"}</button>
        <p aria-live="polite">
          {state === "saved" && <>저장했어요. <Link href="/jobs" className="font-bold text-cobalt underline">맞는 공고 보기</Link></>}
          {state === "error" && <span className="text-lack">저장하지 못했어요. 인터넷 연결이나 Firestore 규칙을 확인해 주세요.</span>}
        </p>
      </div>
    </form>
    <SpecCard form={form} />
    </div>
  );
}

// 입력하는 대로 채워지는 나의 카드. 소개 장면의 공고 카드와 같은 종이다.
function SpecCard({ form }: { form: Profile }) {
  const done = form.experiences.filter((x) => x.title.trim()).length;
  return (
    <aside className="rise hidden lg:sticky lg:top-28 lg:block" style={{ "--i": 5 } as React.CSSProperties} aria-label="입력한 스펙 미리보기">
      <div {...tilting} className="card tilt flex min-h-[27rem] flex-col p-7">
        <p className="font-bold text-cobalt">{form.schoolType} · {form.grade}</p>
        <p className="display mt-3 text-4xl">{form.major || "전공을 골라 주세요"}</p>
        <div className="mt-6 flex flex-wrap gap-1.5">{form.certificates.slice(0, 6).map((c) => <span key={c} className="tag rise">{c}</span>)}{form.certificates.length > 6 && <span className="tag">외 {form.certificates.length - 6}개</span>}</div>
        <dl className="mt-auto pt-8">
          {([["자격증", form.certificates.length], ["기술·장비", form.skills.length], ["경험", done]] as const).map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between border-t border-line py-2"><dt className="text-soft">{k}</dt><dd className="display text-2xl">{v}</dd></div>
          ))}
        </dl>
      </div>
    </aside>
  );
}
function Pick({ name, value, onChange, options, placeholder, required }: { name: string; value: string; onChange: (v: string) => void; options: string[]; placeholder?: string; required?: boolean }) {
  return <label><span className="mb-1 block text-sm font-semibold">{name}</span><select className="field" required={required} value={value} onChange={(e) => onChange(e.target.value)}>{placeholder && <option value="" disabled>{placeholder}</option>}{options.map((o) => <option key={o}>{o}</option>)}</select></label>;
}
function Tags({ name, hint, values, onChange, text, setText, suggestions }: { name: string; hint: string; values: string[]; onChange: (v: string[]) => void; text: string; setText: (t: string) => void; suggestions?: string[] }) {
  const id = suggestions ? "cert-list" : undefined;
  const add = () => {
    onChange(mergeTags(values, text));
    setText("");
  };
  return (
    <div>
      <label><span className="mb-1 block text-sm font-semibold">{name}</span>
        <span className="flex gap-2"><input className="field" list={id} value={text} placeholder={hint} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } }} /></span></label>
      {suggestions && <datalist id={id}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
      <p className="mt-1 text-sm text-soft">입력하고 Enter를 누르면 추가돼요.</p>
      <div className="mt-2 flex flex-wrap gap-2">{values.map((v) => <button type="button" key={v} aria-label={`${v} 삭제`} onClick={() => onChange(values.filter((x) => x !== v))} className="min-h-11 rounded-lg bg-[#e1e8fb] px-3 font-semibold text-[#1c36a3]">{v} <span aria-hidden>×</span></button>)}</div>
    </div>
  );
}
