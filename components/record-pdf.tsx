"use client";
import { useEffect, useRef, useState } from "react";
import { postAI } from "@/lib/client";
import { openPdf, pdfPhotos, pdfText, SCAN_PAGES } from "@/lib/pdf";
import { isEmptyRead, readRecord, type RecordRead } from "@/lib/record";
import { mergeRecord } from "@/lib/profile";
import { RECORD_PARTS, type Profile, type RecordPart } from "@/lib/types";
import { Reading } from "./reading";
import { glide } from "./smooth";

const PARTS = Object.keys(RECORD_PARTS) as RecordPart[];
type Step = { at: "idle" } | { at: "busy"; text: string } | { at: "scan"; why: string } | { at: "done"; read: RecordRead; byAI: boolean } | { at: "filled" };

/* 생기부 PDF로 칸을 채운다. 글자가 든 PDF는 기기 안에서 읽고, 스캔한 PDF만 물어본 뒤 AI에게 보낸다. 읽은 내용은 확인하고 눌러야 칸에 들어간다. */
export function RecordPdf({ form, onFill }: { form: Profile; onFill: (next: Profile) => void }) {
  const [step, setStep] = useState<Step>({ at: "idle" }), [error, setError] = useState(""), [over, setOver] = useState(false), [name, setName] = useState("");
  const file = useRef<File | null>(null), turn = useRef(0), input = useRef<HTMLInputElement>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => () => { turn.current++; }, []);
  // 결과 창이 접히면 화면이 아래로 밀리므로, 채워진 칸이 보이는 곳으로 돌아온다.
  useEffect(() => { if (step.at === "filled" && box.current) glide(scrollY + box.current.getBoundingClientRect().top - 110); }, [step.at]);

  // 읽는 도중에 다른 파일을 고르거나 화면을 떠나면 앞의 결과는 버린다.
  async function work(job: (say: (text: string) => void) => Promise<Step>) {
    const mine = ++turn.current, now = () => mine === turn.current;
    setError(""); setStep({ at: "busy", text: "파일을 여는 중이에요." });
    try { const next = await job((text) => now() && setStep({ at: "busy", text })); if (now()) setStep(next); }
    catch (e) { if (now()) { setStep({ at: "idle" }); setError(e instanceof Error ? e.message : "파일을 읽지 못했어요. 다시 시도해 주세요."); } }
  }
  function take(f?: File | null) {
    if (!f) return;
    file.current = f; setName(f.name);
    work(async (say) => {
      const doc = await openPdf(f);
      try {
        const read = readRecord(await pdfText(doc, (n) => say(`${doc.numPages}쪽 가운데 ${n}쪽을 읽고 있어요.`)));
        return read ? { at: "done", read, byAI: false } : { at: "scan", why: "글자를 바로 꺼낼 수 없는 파일이에요. 스캔했거나 사진으로 만든 PDF 같아요." };
      } finally { doc.loadingTask.destroy(); }
    });
  }
  const scan = () => work(async (say) => {
    const mine = turn.current;
    const doc = await openPdf(file.current!);
    let pages: string[];
    try { pages = await pdfPhotos(doc, (n) => say(`${Math.min(doc.numPages, SCAN_PAGES)}쪽 가운데 ${n}쪽을 준비하고 있어요.`)); } finally { doc.loadingTask.destroy(); }
    if (mine !== turn.current) return { at: "idle" };
    say("스펙업 AI 엔진이 생기부를 옮겨 적고 있어요.");
    const read: RecordRead = await (await postAI("record", { pages })).json();
    if (isEmptyRead(read)) throw new Error("읽은 내용이 없어요.");
    return { at: "done", read, byAI: true };
  });

  const busy = step.at === "busy", read = step.at === "done" ? step.read : null;
  const merged = read && mergeRecord(form, read);
  const replaced = read ? PARTS.filter((k) => read.record[k] && form.record[k].trim()) : [];
  return (
    <div className="mt-7" ref={box}>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) take(e.dataTransfer.files[0]); }}
        className={`flex flex-wrap items-center gap-x-5 gap-y-3 border-y-[1.5px] border-ink py-5 transition-colors duration-500 ${over ? "bg-hot" : ""}`}>
        <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="생기부 PDF 고르기" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => input.current?.click()}>{name && !busy ? "다른 PDF 올리기" : "PDF로 채우기"}</button>
        <p className="min-w-0 flex-1 basis-56 break-words text-[15px] text-soft">{name || "생기부 PDF를 올리면 칸에 나눠 넣어 드려요. 파일은 이 기기 안에서 읽어요."}</p>
      </div>
      <div aria-live="polite">
        {step.at === "busy" && <div className="mt-7"><Reading>{step.text}</Reading></div>}
        {error && <p className="mt-4 text-lack" role="alert">{error}</p>}
        {step.at === "filled" && <p className="mt-4 font-semibold">칸에 넣었어요. 틀린 곳이 없는지 읽어 본 뒤 스펙 저장하기를 눌러 주세요.</p>}
        {step.at === "scan" && (
          <div className="unfold mt-5 bg-white p-6 lg:p-8">
            <p className="serif text-xl leading-snug lg:text-2xl">{step.why}</p>
            <p className="mt-4">AI로 읽을 수 있어요. 그러려면 이름과 주민등록번호가 보이는 쪽까지 파일 전체({SCAN_PAGES}쪽까지)가 외부 AI 서비스로 전송되고, 그곳에서 내용을 확인할 수도 있어요. 첫 쪽을 빼거나 번호를 가린 PDF로 올리는 편이 안전해요.</p>
            <div className="mt-6 flex flex-wrap gap-2"><button type="button" className="btn btn-sm" onClick={scan}>전송하고 AI로 읽기</button><button type="button" className="btn btn-line btn-sm" onClick={() => { setStep({ at: "idle" }); setName(""); }}>그만두기</button></div>
          </div>)}
        {read && merged && (
          <div className="unfold mt-5 bg-white p-6 lg:p-8">
            <p className="serif text-xl leading-snug lg:text-2xl">이만큼 읽었어요.</p>
            <dl className="mt-5 border-b border-line">
              {PARTS.filter((k) => read.record[k]).map((k) => <Row key={k} name={RECORD_PARTS[k]} side={`${read.record[k].length.toLocaleString()}자`}>{read.record[k]}</Row>)}
              {read.awards.length > 0 && <Row name="수상 기록" side={`${read.awards.length}개`}>{read.awards.map((a) => `${a.title}${a.date && ` (${a.date})`}`).join(", ")}</Row>}
              {read.certificates.length > 0 && <Row name="자격증" side={`${read.certificates.length}개`}>{read.certificates.join(", ")}</Row>}
            </dl>
            <div className="mt-4 space-y-1 text-[15px] text-soft">
              {PARTS.some((k) => !read.record[k]) && <p>{PARTS.filter((k) => !read.record[k]).map((k) => RECORD_PARTS[k]).join(", ")} 내용은 찾지 못했어요.</p>}
              {read.cut && <p>칸보다 길어서 국어, 영어 같은 공통 과목이나 끝부분을 덜어냈어요.</p>}
              {merged.skippedAwards.length > 0 && <p className="text-part">수상 기록은 15개까지 넣을 수 있어요. 제외되는 상 · {merged.skippedAwards.join(", ")}</p>}
              {merged.skippedCertificates.length > 0 && <p className="text-part">자격증은 30개까지 넣을 수 있어요. 제외되는 자격증 · {merged.skippedCertificates.join(", ")}</p>}
              {step.at === "done" && step.byAI && <p>AI가 사진을 보고 옮긴 글이라 틀린 글자가 있을 수 있어요.</p>}
              {replaced.length > 0 && <p className="font-semibold text-ink">지금 적혀 있는 {replaced.map((k) => RECORD_PARTS[k]).join(", ")} 내용은 이 글로 바뀌어요.</p>}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-sm" onClick={() => { onFill(merged.profile); setStep({ at: "filled" }); }}>칸에 넣기</button>
              <button type="button" className="btn btn-line btn-sm" onClick={() => { setStep({ at: "idle" }); setName(""); }}>그만두기</button>
              {step.at === "done" && !step.byAI && <button type="button" className="min-h-11 px-2 text-[15px] underline underline-offset-4" onClick={() => setStep({ at: "scan", why: "내용이 잘못 나뉘었다면 AI로 다시 읽어 보세요." })}>잘못 읽었어요</button>}
            </div>
          </div>)}
      </div>
    </div>
  );
}
const Row = ({ name, side, children }: { name: string; side: string; children: string }) => (
  <div className="border-t border-line py-4"><dt className="flex justify-between gap-4 font-semibold"><span>{name}</span><span className="shrink-0">{side}</span></dt><dd className="mt-1 line-clamp-2 text-[15px] text-soft">{children}</dd></div>
);
