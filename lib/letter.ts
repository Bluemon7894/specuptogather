export type Section = { head: string; body: string };

export function hasBody(letter = "") {
  return letter.split("\n").some((line) => line.trim() && !line.startsWith("## "));
}

// 기존에 저장한 제목 없는 글과 "## 제목" 형식을 모두 읽는다.
export function readSections(letter: string): Section[] {
  const parts = letter.replace(/\r\n?/g, "\n").split(/^(?=## )/m);
  return parts.map((part, index) => {
    const heading = part.match(/^## (.*)(?:\n|$)/);
    const body = heading ? part.slice(heading[0].length) : part;
    return {
      head: heading?.[1].trim() ?? "",
      body: index < parts.length - 1 ? body.replace(/\n\n$/, "") : body,
    };
  });
}

export function writeSections(parts: Section[]) {
  return parts.map(({ head, body }) => head ? `## ${head}\n${body}` : body).join("\n\n");
}

export const EMPTY = writeSections(
  ["지원동기", "직무 역량", "실습·프로젝트 경험", "입사 후 계획"].map((head) => ({ head, body: "" })),
);

export function plainLetter(letter: string) {
  return readSections(letter)
    .filter(({ body }) => body.trim())
    .map(({ head, body }) => [head, body].filter(Boolean).join("\n"))
    .join("\n\n");
}

export type SaveState = "idle" | "pending" | "saved" | "failed";

// Firestore는 요청 순서로 쓰기를 큐에 넣는다. 이전 요청의 응답으로 새 편집의 상태를 바꾸지 않는다.
export function createLetterSaver(write: (text: string) => Promise<void>, report: (state: SaveState) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let revision = 0;
  let pending: string | undefined;
  let writing: Promise<boolean> | undefined;

  function flush(): Promise<boolean> {
    clearTimeout(timer);
    if (pending === undefined) return writing ?? Promise.resolve(true);

    const value = pending;
    const version = revision;
    pending = undefined;
    writing = write(value === EMPTY ? "" : value).then(() => {
      if (version !== revision) return false;
      writing = undefined;
      report("saved");
      return true;
    }, () => {
      if (version !== revision) return false;
      writing = undefined;
      pending = value;
      report("failed");
      return false;
    });
    return writing;
  }

  function stage(text: string) {
    clearTimeout(timer);
    revision++;
    pending = text;
    report("pending");
    timer = setTimeout(flush, 900);
  }

  return { stage, flush, isDirty: () => pending !== undefined || !!writing };
}
