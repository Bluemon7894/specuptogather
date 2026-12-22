"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { PageHead } from "./type";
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
    <>
    <form onSubmit={submit} className="lg:w-[53%]">
      <PageHead word="SPEC" title="내 스펙" />
      <p className="rise mt-5 max-w-lg text-soft" style={{ "--i": 4 } as React.CSSProperties}>AI 분석을 누르면 여기 적은 내용이 구글 제미나이로 전송돼요. 구글이 내용을 확인하거나 서비스 개선에 쓸 수 있으니 이름, 연락처, 주민등록번호는 적지 마세요.</p>
      <section className="rise mt-14 space-y-11" style={{ "--i": 6 } as React.CSSProperties}>
        <div className="grid gap-8 sm:grid-cols-3">
          <Pick name="학교 유형" value={form.schoolType} onChange={(v) => set("schoolType", v)} options={["특성화고", "마이스터고", "일반고 직업반"]} />
          <Pick name="전공 계열" value={form.major} onChange={(v) => set("major", v)} options={MAJOR_NAMES} placeholder="선택해 주세요" required />
          <Pick name="학년" value={form.grade} onChange={(v) => set("grade", v)} options={["1학년", "2학년", "3학년", "졸업"]} />
        </div>
        <fieldset>
          <legend className="label">희망 근무 지역</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {REGIONS.map((r) => { const on = form.regions.includes(r); return (
              <button key={r} type="button" aria-pressed={on} onClick={() => set("regions", on ? form.regions.filter((x) => x !== r) : [...form.regions, r])}
                className={`min-h-11 rounded-lg px-4 transition-colors duration-500 ${on ? "bg-lamp font-semibold text-ground" : "ring-1 ring-inset ring-line hover:bg-hot hover:ring-hot"}`}>{r}</button>); })}
          </div>
        </fieldset>
        <Tags name="자격증" hint="예: 전기기능사" values={form.certificates} onChange={(v) => set("certificates", v)} text={drafts.certificates} setText={(t) => { setDrafts((d) => ({ ...d, certificates: t })); setState("idle"); }} suggestions={CERT_SUGGESTIONS} />
        <Tags name="다룰 수 있는 기술·장비" hint="예: AutoCAD, 납땜, Python" values={form.skills} onChange={(v) => set("skills", v)} text={drafts.skills} setText={(t) => { setDrafts((d) => ({ ...d, skills: t })); setState("idle"); }} />
      </section>
      <section className="mt-24">
        <h2 className="display text-3xl lg:text-4xl">실습·프로젝트·활동 경험</h2>
        <p className="mt-3 text-soft">맡은 일, 어려웠던 점, 결과를 적을수록 자소서가 구체적이에요.</p>
        <div className="mt-8 space-y-10">
          {form.experiences.map((x, i) => (
            <div key={i} className="space-y-6 border-t border-line pt-7">
              <div className="grid gap-6 sm:grid-cols-[2fr_1fr]">
                <label><span className="label">활동 이름</span><input className="field" maxLength={100} value={x.title} onChange={(e) => setExp(i, { title: e.target.value })} placeholder="예: 스마트 조명 제작 프로젝트" /></label>
                <label><span className="label">기간</span><input className="field" maxLength={50} value={x.period} onChange={(e) => setExp(i, { period: e.target.value })} placeholder="예: 2026년 3~6월" /></label>
              </div>
              <label className="block"><span className="label">내가 한 일과 결과</span><textarea className="field" rows={4} maxLength={1000} value={x.description} onChange={(e) => setExp(i, { description: e.target.value })} /></label>
              <button type="button" className="min-h-11 text-sm text-lack" onClick={() => set("experiences", form.experiences.filter((_, n) => n !== i))}>이 경험 삭제</button>
            </div>
          ))}
        </div>
        {form.experiences.length < 10 && <button type="button" className="btn btn-line btn-sm mt-4" onClick={() => set("experiences", [...form.experiences, { title: "", period: "", description: "" }])}>경험 추가</button>}
      </section>
      <section className="mt-24">
        <label><span className="display block text-3xl lg:text-4xl">나의 강점과 일하는 방식</span><textarea className="field mt-3" rows={3} maxLength={1000} value={form.strengths} onChange={(e) => set("strengths", e.target.value)} placeholder="예: 작업 전에 순서를 적어 두고 확인하는 편이에요." /></label>
      </section>
      <div className="sticky bottom-0 z-10 mt-14 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ink bg-(--page) py-4">
        <button className="btn" disabled={state === "saving"}>{state === "saving" ? "저장하는 중" : "스펙 저장하기"}</button>
        <p aria-live="polite">
          {state === "saved" && <>저장했어요. <Link href="/jobs" className="font-semibold text-lamp underline underline-offset-4">맞는 공고 보기</Link></>}
          {state === "error" && <span className="text-lack">저장하지 못했어요. 인터넷 연결이나 Firestore 규칙을 확인해 주세요.</span>}
        </p>
      </div>
    </form>
    <SpecCount form={form} />
    </>
  );
}

// 스펙이 하나 늘 때마다 숫자가 돌아 나온다.
function SpecCount({ form }: { form: Profile }) {
  const done = form.experiences.filter((x) => x.title.trim()).length, total = form.certificates.length + form.skills.length + done;
  return (
    <aside className="fixed bottom-12 right-11 hidden text-right lg:block" aria-label="입력한 스펙 요약">
      <p key={total} className="turn display text-[min(26vw,54svh)] !leading-[.9] text-lamp">{total}</p>
      <p className="mt-6 text-xl font-semibold">{form.major ? `${form.major} · ${form.grade}` : "전공을 골라 주세요"}</p>
      <p>자격증 {form.certificates.length}, 기술 {form.skills.length}, 경험 {done}</p>
    </aside>
  );
}
function Pick({ name, value, onChange, options, placeholder, required }: { name: string; value: string; onChange: (v: string) => void; options: string[]; placeholder?: string; required?: boolean }) {
  return <label><span className="label">{name}</span><select className="field" required={required} value={value} onChange={(e) => onChange(e.target.value)}>{placeholder && <option value="" disabled>{placeholder}</option>}{options.map((o) => <option key={o}>{o}</option>)}</select></label>;
}
function Tags({ name, hint, values, onChange, text, setText, suggestions }: { name: string; hint: string; values: string[]; onChange: (v: string[]) => void; text: string; setText: (t: string) => void; suggestions?: string[] }) {
  const id = suggestions ? "cert-list" : undefined;
  const add = () => {
    onChange(mergeTags(values, text));
    setText("");
  };
  return (
    <div>
      <label><span className="label">{name}</span>
        <span className="flex gap-2"><input className="field" list={id} value={text} placeholder={hint} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } }} /></span></label>
      {suggestions && <datalist id={id}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
      <p className="mt-1 text-sm text-soft">입력하고 Enter를 누르면 추가돼요.</p>
      <div className="mt-2 flex flex-wrap gap-2">{values.map((v) => <button type="button" key={v} aria-label={`${v} 삭제`} onClick={() => onChange(values.filter((x) => x !== v))} className="min-h-11 rounded-lg bg-ink px-4 text-ground transition-colors duration-500 hover:bg-hot hover:text-ink">{v} <span aria-hidden>×</span></button>)}</div>
    </div>
  );
}
