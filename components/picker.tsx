"use client";
import { useEffect, useId, useRef, useState } from "react";

type Props = { name: string; value: string[]; onChange: (v: string[]) => void; options: string[]; multi?: boolean; all?: string; placeholder?: string; error?: string; id?: string };

/* 사이트 모양에 맞춘 선택 창. PC에서는 칸 아래로 펼쳐지고 휴대폰에서는 화면 아래에서 올라온다.
   multi 면 여러 개를 고를 수 있고, all 은 모두 해제하는 항목의 이름이다. */
export function Picker({ name, value, onChange, options, multi, all, placeholder = "선택해 주세요", error, id }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), list = useRef<HTMLDivElement>(null), label = useId();
  const items = all ? [all, ...options] : options;
  const isOn = (o: string) => (o === all ? !value.length : value.includes(o));
  const close = (focus = true) => { setOpen(false); if (focus) button.current?.focus(); };

  useEffect(() => {
    if (!open) return;
    (list.current!.querySelector<HTMLElement>('[aria-selected="true"]') ?? list.current!.querySelector<HTMLElement>('[role="option"]'))?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => { if (!box.current!.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  function choose(o: string) {
    if (o === all) { onChange([]); return close(); }
    if (!multi) { onChange([o]); return close(); }
    onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  }
  function keys(e: React.KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); return close(); }
    if (e.key === "Tab") return setOpen(false);
    const all_ = [...list.current!.querySelectorAll<HTMLElement>('[role="option"]')], at = all_.indexOf(document.activeElement as HTMLElement);
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    const to = step ? (at + step + all_.length) % all_.length : e.key === "Home" ? 0 : e.key === "End" ? all_.length - 1 : -1;
    if (to >= 0) { e.preventDefault(); all_[to].focus(); }
  }
  const shown = !value.length ? all ?? placeholder : value.length === 1 ? value[0] : `${value[0]} 외 ${value.length - 1}`;

  return (
    <div ref={box} className="relative min-w-0">
      <span id={label} className="label">{name}</span>
      <button ref={button} id={id} type="button" className="field pick flex items-center justify-between gap-2 text-left" aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${label} ${label}-v`} aria-describedby={error ? `${label}-e` : undefined} onClick={() => setOpen(!open)}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); } }}>
        <span id={`${label}-v`} className={`truncate ${!value.length && !all ? "text-soft" : ""}`}>{shown}</span>
        <svg aria-hidden viewBox="0 0 12 8" className={`w-3 shrink-0 transition-transform duration-500 ease-glide ${open ? "-rotate-180" : ""}`}><path d="M1 1.5 6 6.5l5-5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
      </button>
      {error && <p id={`${label}-e`} role="alert" className="mt-2 text-sm font-semibold text-lack">{error}</p>}
      {open && <>
        <div aria-hidden className="sheet-back lg:hidden" onClick={() => close()} />
        <div className="sheet" data-lenis-prevent onKeyDown={keys}>
          <div className="mb-3 flex items-center justify-between lg:hidden"><b className="serif text-2xl">{name}</b><button type="button" className="min-h-11 px-2 font-semibold" onClick={() => close()}>{multi ? "완료" : "닫기"}</button></div>
          <div ref={list} role="listbox" aria-labelledby={label} aria-multiselectable={multi || undefined} className={options.length > 13 ? "grid grid-cols-3" : options.length > 6 ? "grid grid-cols-2 lg:grid-cols-1" : "grid"}>
            {items.map((o, i) => <button key={o} type="button" role="option" aria-selected={isOn(o)} tabIndex={-1} style={{ "--i": Math.min(i, 12) } as React.CSSProperties} className={`option ${o === all && options.length > 13 ? "col-span-3" : ""}`} onClick={() => choose(o)}>{o}</button>)}
          </div>
          {multi && <p className="mt-3 hidden text-sm text-soft lg:block">여러 개를 고를 수 있어요.</p>}
        </div>
      </>}
    </div>
  );
}
