"use client";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { ask } from "./ask";
import { useAuth } from "./auth";
import { Picker } from "./picker";
import { RecordPdf } from "./record-pdf";
import { PageHead } from "./type";
import { findCertificates, MAJOR_NAMES, REGIONS } from "@/lib/catalog";
import { SAMPLE_PROFILE } from "@/lib/sample-profile";
import { mergeTags, prepareProfile, tagError, type ProfileIssue } from "@/lib/profile";
import { emptyProfile, hasRecord, isProfileReady, RECORD_PARTS, type Profile, type RecordPart } from "@/lib/types";

const emptyDrafts = { certificates: "", skills: "" };

export function ProfileForm() {
  const { profile, saveProfile, error } = useAuth();
  const [form, setForm] = useState<Profile>(profile ?? emptyProfile);
  const [state, setState] = useState<"idle" | "dirty" | "saved" | "error">("idle");
  const [saving, setSaving] = useState(false);
  const [issue, setIssue] = useState<ProfileIssue | null>(null);
  const [drafts, setDrafts] = useState(emptyDrafts);

  // 저장 중 다시 입력했다면 서버에서 돌아온 이전 값이 새 입력을 덮지 않게 한다.
  useEffect(() => {
    if (profile && !saving && (state === "idle" || state === "saved")) setForm(profile);
  }, [profile, saving, state]);
  useEffect(() => {
    if (!saving && state !== "dirty" && state !== "error") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving, state]);

  function changed() {
    setState("dirty");
    setIssue(null);
  }
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    changed();
  };
  const setDraft = (key: keyof typeof drafts, text: string) => {
    setDrafts((d) => ({ ...d, [key]: text }));
    changed();
  };
  const setExp = (i: number, patch: Partial<Profile["experiences"][number]>) =>
    set("experiences", form.experiences.map((e, n) => (n === i ? { ...e, ...patch } : e)));

  const setAward = (i: number, patch: Partial<Profile["awards"][number]>) =>
    set("awards", form.awards.map((e, n) => (n === i ? { ...e, ...patch } : e)));

  async function fillSample() {
    if (state !== "idle" && !(await ask("예시로 바꿀까요?", "예시로 채우기", "지금까지 입력한 스펙과 생기부 내용이 모두 예시로 바뀌어요."))) return;
    setForm(SAMPLE_PROFILE);
    setDrafts(emptyDrafts);
    changed();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const next = prepareProfile(form, drafts);
    if ("field" in next) {
      setIssue(next);
      const el = document.getElementById(next.field);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
      return;
    }
    // 아직 Enter를 누르지 않은 항목도 먼저 반영해 저장 중에 입력한 태그와 구분한다.
    setForm(next);
    setDrafts(emptyDrafts);
    setState("idle");
    setSaving(true);
    try {
      await saveProfile(next);
      setState((current) => current === "dirty" ? current : "saved");
    } catch {
      setState("error");
    } finally {
      setSaving(false);
    }
  }

  if (error && !profile) return (
    <div>
      <PageHead word="SPEC" title="저장한 스펙을 다시 불러와 주세요" />
      <button className="btn mt-6" onClick={() => window.location.reload()}>다시 불러오기</button>
    </div>
  );

  return (
    <>
    <form onSubmit={submit} className="lg:w-[53%]">
      <PageHead word="SPEC" title="스펙을 알려 주세요" />
      <p className="rise mt-5 max-w-lg text-soft" style={{ "--i": 4 } as React.CSSProperties}>AI 분석을 누르면 여기 적은 내용이 외부 AI 서비스로 전송돼요. 그곳에서 내용을 확인하거나 서비스 개선에 쓸 수 있으니 이름, 연락처, 주민등록번호는 적지 마세요.</p>
      {!profile && <button type="button" className="btn btn-line btn-sm rise mt-6" disabled={saving} onClick={fillSample}>가상의 예시로 채워 보기</button>}
      <section className="rise mt-14 space-y-11" style={{ "--i": 6 } as React.CSSProperties}>
        <div className="relative z-20 grid gap-8 sm:grid-cols-3">
          <Picker name="학교 유형" value={[form.schoolType]} onChange={([v]) => set("schoolType", v)} options={["특성화고", "마이스터고", "일반고 직업반"]} />
          <Picker id="major" name="전공 계열" value={form.major ? [form.major] : []} onChange={([v]) => set("major", v)} options={MAJOR_NAMES} error={issue?.field === "major" ? issue.message : undefined} />
          <Picker name="학년" value={[form.grade]} onChange={([v]) => set("grade", v)} options={["1학년", "2학년", "3학년", "졸업"]} />
        </div>
        <fieldset>
          <legend className="label">희망 근무 지역</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {REGIONS.map((r) => { const on = form.regions.includes(r); return (
              <button key={r} type="button" aria-pressed={on} onClick={() => set("regions", on ? form.regions.filter((x) => x !== r) : [...form.regions, r])}
                className={`min-h-11 rounded-lg px-4 transition-colors duration-500 ${on ? "bg-lamp font-semibold text-ground" : "ring-1 ring-inset ring-line hover:bg-hot hover:ring-hot"}`}>{r}</button>); })}
          </div>
        </fieldset>
        <Tags field="certificates" name="자격증" hint="예: 전기기능사" values={form.certificates} onChange={(v) => set("certificates", v)} text={drafts.certificates} setText={(t) => setDraft("certificates", t)} find={findCertificates} />
        <Tags field="skills" name="다룰 수 있는 기술·장비" hint="예: AutoCAD, 납땜, Python" values={form.skills} onChange={(v) => set("skills", v)} text={drafts.skills} setText={(t) => setDraft("skills", t)} />
      </section>
      <section className="mt-24">
        <h2 className="display text-3xl lg:text-4xl">실습·프로젝트·활동 경험</h2>
        <p className="mt-3 text-soft">맡은 일, 어려웠던 점, 결과를 적을수록 자소서가 구체적이에요.</p>
        <div className="mt-8 space-y-10">
          {form.experiences.map((x, i) => (
            <div key={i} className="space-y-6 border-t border-line pt-7">
              <div className="grid gap-6 sm:grid-cols-[2fr_1fr]">
                <label><span className="label">활동 이름</span>
                  <input id={`experience-${i}`} className="field" maxLength={100} value={x.title} onChange={(e) => setExp(i, { title: e.target.value })} placeholder="예: 스마트 조명 제작 프로젝트" aria-invalid={issue?.field === `experience-${i}`} />
                  {issue?.field === `experience-${i}` && <span role="alert" className="text-sm text-lack">{issue.message}</span>}
                </label>
                <label><span className="label">기간</span><input className="field" maxLength={50} value={x.period} onChange={(e) => setExp(i, { period: e.target.value })} placeholder="예: 2026년 3~6월" /></label>
              </div>
              <label className="block"><span className="label">맡은 일과 결과</span><textarea className="field" rows={4} maxLength={1000} value={x.description} onChange={(e) => setExp(i, { description: e.target.value })} /></label>
              <button type="button" className="min-h-11 text-sm text-lack" onClick={() => set("experiences", form.experiences.filter((_, n) => n !== i))}>이 경험 삭제</button>
            </div>
          ))}
        </div>
        {form.experiences.length < 10 && <button type="button" className="btn btn-line btn-sm mt-4" onClick={() => set("experiences", [...form.experiences, { title: "", period: "", description: "" }])}>경험 추가</button>}
      </section>
      <section className="mt-24">
        <h2 className="display text-3xl lg:text-4xl">수상 기록</h2>
        <p className="mt-3 text-soft">무엇을 해서 받았는지 적어 주세요. 전공과 이어지는 상만 평가에 들어가고, 개근상 같은 상은 점수를 올리지 않아요.</p>
        <div className="mt-8 space-y-10">
          {form.awards.map((x, i) => (
            <div key={i} className="space-y-6 border-t border-line pt-7">
              <div className="grid gap-6 sm:grid-cols-[2fr_1fr]">
                <label><span className="label">상 이름</span>
                  <input id={`award-${i}`} className="field" maxLength={100} value={x.title} onChange={(e) => setAward(i, { title: e.target.value })} placeholder="예: 기능경진대회 전기 부문 은상" aria-invalid={issue?.field === `award-${i}`} />
                  {issue?.field === `award-${i}` && <span role="alert" className="text-sm text-lack">{issue.message}</span>}
                </label>
                <label><span className="label">받은 때</span><input className="field" maxLength={30} value={x.date} onChange={(e) => setAward(i, { date: e.target.value })} placeholder="예: 2026년 5월" /></label>
              </div>
              <label className="block"><span className="label">무엇을 해서 받았나요</span><textarea className="field" rows={2} maxLength={500} value={x.description} onChange={(e) => setAward(i, { description: e.target.value })} /></label>
              <button type="button" className="min-h-11 text-sm text-lack" onClick={() => set("awards", form.awards.filter((_, n) => n !== i))}>이 상 삭제</button>
            </div>
          ))}
        </div>
        {form.awards.length < 15 && <button type="button" className="btn btn-line btn-sm mt-4" onClick={() => set("awards", [...form.awards, { title: "", date: "", description: "" }])}>수상 추가</button>}
      </section>
      <RecordBox form={form} onChange={(v) => set("record", v)} onFill={(next) => { setForm(next); changed(); }} />
      <section className="mt-24">
        <label><span className="display block text-3xl lg:text-4xl">강점과 일하는 방식</span><textarea className="field mt-3" rows={3} maxLength={1000} value={form.strengths} onChange={(e) => set("strengths", e.target.value)} placeholder="예: 작업 전에 순서를 적어 두고 확인하는 편이에요." /></label>
      </section>
      <div className="save-bar sticky bottom-0 z-10 mt-14 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ink bg-(--page) py-4">
        <button className="btn" disabled={saving}>{saving ? "저장하는 중" : "스펙 저장하기"}</button>
        <p aria-live="polite">
          {state === "dirty" && <span className="text-sm">저장하지 않은 변경 사항이 있어요.</span>}
          {state === "saved" && <>저장했어요. {isProfileReady(profile) && <Link href="/pick" transitionTypes={["pick-next"]} className="font-semibold text-lamp underline underline-offset-4">이 스펙으로 공고 추천받기</Link>}</>}
          {state === "error" && <span className="text-lack">저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.</span>}
        </p>
      </div>
    </form>
    <SpecCount form={form} />
    </>
  );
}

const RECORD_HINT: Record<RecordPart, [number, string]> = {
  subjects: [8000, "예: 전기 설비 - 시퀀스 제어 실습에서 회로를 스스로 설계하고…"],
  activities: [3000, "예: 전기 안전 동아리에서 실습실 점검을 맡아…"],
  career: [3000, "예: 발전 설비를 견학하고 설비 보전 업무를 조사해…"],
  opinion: [2000, "예: 맡은 일을 끝까지 확인하며…"],
};
// 생기부는 길어서 한 번에 한 부분씩 펼친다. 채운 부분에는 글자 수가 보인다.
function RecordBox({ form, onChange, onFill }: { form: Profile; onChange: (v: Profile["record"]) => void; onFill: (next: Profile) => void }) {
  const { record } = form;
  const [part, setPart] = useState<RecordPart>("subjects"), [max, hint] = RECORD_HINT[part];
  return (
    <section className="mt-24">
      <h2 className="display text-3xl lg:text-4xl">학교생활기록부</h2>
      <p className="mt-3 text-soft">나이스나 정부24에서 받은 생기부 PDF를 올리거나, 필요한 부분만 붙여 넣으세요. AI는 칭찬이 아니라 실제로 한 일만 봐요. 이름과 학교 이름이 남아 있으면 지워 주세요. 전화번호와 주민등록번호는 저장할 때 저절로 지워요.</p>
      <RecordPdf form={form} onFill={onFill} />
      <div className="mt-7 flex flex-wrap gap-2" role="group" aria-label="생기부 부분">
        {(Object.keys(RECORD_PARTS) as RecordPart[]).map((k) => <button key={k} type="button" aria-pressed={part === k} onClick={() => setPart(k)} className={`min-h-11 rounded-lg px-4 transition-colors duration-500 ${part === k ? "bg-lamp font-semibold text-ground" : "ring-1 ring-inset ring-line hover:bg-hot hover:ring-hot"}`}>{RECORD_PARTS[k]}{record[k].trim() && <span className="ml-2 text-sm font-normal">{record[k].length.toLocaleString()}자</span>}</button>)}
      </div>
      <label key={part} className="rise mt-6 block"><span className="label">{RECORD_PARTS[part]}</span><textarea className="field" rows={8} maxLength={max} value={record[part]} placeholder={hint} onChange={(e) => onChange({ ...record, [part]: e.target.value })} /></label>
      <p className="mt-1 text-right text-sm text-soft">{record[part].length.toLocaleString()} / {max.toLocaleString()}자</p>
    </section>
  );
}

// 스펙이 하나 늘 때마다 숫자가 돌아 나온다.
function SpecCount({ form }: { form: Profile }) {
  const done = form.experiences.filter((x) => x.title.trim()).length, won = form.awards.filter((x) => x.title.trim()).length, total = form.certificates.length + form.skills.length + done + won;
  return (
    <aside className="fixed bottom-12 right-11 hidden text-right lg:block" aria-label="입력한 스펙 요약">
      <p key={total} className="turn display text-[min(26vw,54svh)] !leading-[.9] text-lamp">{total}</p>
      <p className="mt-6 text-xl font-semibold">{form.major ? `${form.major} · ${form.grade}` : "전공을 골라 주세요"}</p>
      <p>자격증 {form.certificates.length}, 기술 {form.skills.length}, 경험 {done}, 수상 {won}</p>
      {hasRecord(form) && <p>생기부 반영</p>}
    </aside>
  );
}
type TagsProps = {
  field: keyof typeof emptyDrafts;
  name: string;
  hint: string;
  values: string[];
  onChange: (v: string[]) => void;
  text: string;
  setText: (t: string) => void;
  find?: (text: string, except: string[]) => string[];
};
function Tags({ field, name, hint, values, onChange, text, setText, find }: TagsProps) {
  const id = useId(), [focus, setFocus] = useState(false), [at, setAt] = useState(-1);
  const word = text.split(",").at(-1)!.trim();
  const error = tagError(mergeTags(values, text));
  const hits = focus && word && find && !error ? find(word, values).slice(0, 30) : [];
  function add(suggestion?: string) {
    if (!text.trim()) return;
    const next = mergeTags(values, text, suggestion);
    if (tagError(next)) return;
    onChange(next);
    setText("");
    setAt(-1);
  }
  function keys(e: React.KeyboardEvent) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter") { e.preventDefault(); add(hits[at]); }
    else if (hits.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const direction = e.key === "ArrowDown" ? 1 : -1;
      const next = at < 0 && direction < 0 ? hits.length - 1 : (at + direction + hits.length) % hits.length;
      setAt(next);
      document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Escape" && hits.length) {
      e.preventDefault();
      setAt(-1);
      setFocus(false);
    }
  }
  return (
    <div>
      <div className="relative">
        <label><span className="label">{name}</span>
          <input id={field} className="field" value={text} placeholder={hint} autoComplete="off" onChange={(e) => { setText(e.target.value); setAt(-1); setFocus(true); }} onFocus={() => setFocus(true)} onBlur={() => { setFocus(false); setAt(-1); }} onKeyDown={keys}
            aria-invalid={!!error} aria-describedby={`${id}-hint`}
            {...(find ? { role: "combobox", "aria-expanded": hits.length > 0, "aria-controls": hits.length ? id : undefined, "aria-autocomplete": "list" as const, "aria-activedescendant": hits[at] ? `${id}-${at}` : undefined } : {})} /></label>
        {hits.length > 0 && <div className="sheet sheet-drop" id={id} role="listbox" aria-label={`${name} 추천`}>{hits.map((s, i) => <button key={s} id={`${id}-${i}`} type="button" role="option" aria-selected={i === at} tabIndex={-1} className="option" style={{ "--i": i } as React.CSSProperties} onPointerDown={(e) => e.preventDefault()} onClick={() => add(s)}>{s}</button>)}</div>}
      </div>
      <p id={`${id}-hint`} aria-live="polite" className={`mt-1 text-sm ${error ? "text-lack" : "text-soft"}`}>
        {error || `쉼표로 구분해 입력한 뒤 Enter로 추가하세요. (${values.length}/30)`}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">{values.map((v) => <button type="button" key={v} aria-label={`${v} 삭제`} onClick={() => onChange(values.filter((x) => x !== v))} className="min-h-11 rounded-lg bg-ink px-4 text-ground transition-colors duration-500 hover:bg-hot hover:text-ink">{v} <span aria-hidden>×</span></button>)}</div>
    </div>
  );
}
