// AI가 읽는 동안 글자의 굵기가 물결친다.
export function Reading({ children }: { children: string }) {
  return <p role="status" aria-label={children} className="wave serif text-2xl lg:text-3xl">{[...children].map((c, i) => <span key={i} aria-hidden style={{ "--i": i } as React.CSSProperties}>{c}</span>)}</p>;
}
