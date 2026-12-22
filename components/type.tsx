// 큰 영어 글자는 글자마다 왼쪽에 빈 틈이 있다. 그만큼 당겨야 아래 글과 왼쪽 끝이 맞는다.
const SIDE: Record<string, number> = { P: 0.078, F: 0.078, L: 0.078, M: 0.072, D: 0.078, R: 0.078, S: 0.04, J: 0.028, O: 0.04, A: 0.01, "1": 0.07 };
export const pull = (word: string) => ({ marginLeft: `${-(SIDE[word[0]] ?? 0.03)}em` });
// 큰 제목. 한 글자씩 올라오면서 입체로 돌아 앞을 본다. 읽어 주는 이름은 문장 그대로다.
export function Type({ as: Tag = "h1", lines, className = "" }: { as?: "h1" | "h2" | "p"; lines: string[]; className?: string }) {
  let i = 0;
  return (
    <Tag className={`type display ${className}`} aria-label={lines.join(" ")}>
      {lines.map((line, n) => (
        <span key={n} className="ln" aria-hidden>
          {line.split(" ").map((w, k) => <span key={k}>{k > 0 && " "}<span className="wd">{[...w].map((c, m) => <span key={m} className="ch" style={{ "--i": i++ } as React.CSSProperties}>{c}</span>)}</span></span>)}
        </span>
      ))}
    </Tag>
  );
}

// 안쪽 화면의 제목. 큰 영어 낱말 아래에 한글 제목을 둔다.
export function PageHead({ word, title, size = word.length > 8 ? "text-[11.6vw] lg:text-[11vw]" : "text-[14.4vw] lg:text-[12.6vw]", children }: { word: string; title: string; size?: string; children?: React.ReactNode }) {
  return (
    <div>
      <p aria-hidden lang="en" style={pull(word)} className={`type latin whitespace-nowrap !leading-[.92] ${size}`}><span className="ln">{[...word].map((c, i) => <span key={i} className="ch whitespace-pre" style={{ "--i": i } as React.CSSProperties}>{c}</span>)}</span></p>
      <h1 className="display rise mt-5 text-[1.9rem] lg:mt-7 lg:text-[3.2rem]" style={{ "--i": 4 } as React.CSSProperties}>{title}</h1>
      {children}
    </div>
  );
}
