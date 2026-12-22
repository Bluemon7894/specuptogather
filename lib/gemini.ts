import "server-only";
import { HttpError } from "./server-auth";

/* 구글 제미나이 Interactions API. 무료 등급의 Flash 모델만 쓰고, 붐비거나 막히면 다음 모델로 넘어간다. 모두 붐비면 잠깐 쉬었다가 처음부터 다시 시도한다.
   store: false 로 요청 내용이 구글 서버에 대화 기록으로 남지 않게 한다. */
const URL_ = "https://generativelanguage.googleapis.com/v1beta/interactions";
const MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const WAITS = [0, 2000, 5000];
// 구글이 요청을 받아 두고 답하지 않을 때가 있다. 이 시간 안에 답이 시작되지 않으면 다음 모델로 넘어가고, 모두 합쳐 이만큼만 기다린다.
const PATIENCE = Number(process.env.AI_PATIENCE_MS) || 18_000, LIMIT = PATIENCE * 5;
// 방금 막힌 모델은 3분 동안 맨 뒤로 미룬다.
const resting = new Map<string, number>();
const rest = (model: string) => resting.set(model, Date.now() + 180_000);
const inOrder = () => [...MODELS].sort((a, b) => Number((resting.get(a) ?? 0) > Date.now()) - Number((resting.get(b) ?? 0) > Date.now()));

export type Images = string[]; // 화면에서 만든 JPEG(base64)
type Ask = { system: string; input: string; images?: Images; schema?: unknown; signal?: AbortSignal };
type Event = { event_type?: string; delta?: { type?: string; text?: string }; interaction?: { status?: string }; error?: { message?: string } };

async function open({ system, input, images, schema, signal }: Ask, stream: boolean) {
  // 여러 쪽의 사진을 읽고 옮겨 적는 일은 오래 걸려서 더 기다린다.
  const patience = images ? PATIENCE * 5 : stream ? PATIENCE : PATIENCE * 1.5, limit = images ? PATIENCE * 10 : LIMIT;
  let status = 0, reason = "";
  const tried: string[] = [], dead = new Set<string>(), start = Date.now();
  search: for (const wait of WAITS) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    signal?.throwIfAborted();
    for (const model of inOrder()) {
      if (dead.has(model)) continue;
      if (Date.now() - start > limit) break search;
      const slow = new AbortController(), timer = setTimeout(() => slow.abort(), patience);
      const res = await fetch(stream ? `${URL_}?alt=sse` : URL_, {
        method: "POST",
        headers: { "x-goog-api-key": process.env.GEMINI_API_KEY!.trim(), "Content-Type": "application/json", "Api-Revision": "2026-05-20" },
        body: JSON.stringify({
          model, system_instruction: system, store: false, stream,
          input: images ? [...images.map((data) => ({ type: "image", data, mime_type: "image/jpeg", resolution: "high" })), { type: "text", text: input }] : input,
          generation_config: { thinking_level: "low", max_output_tokens: images ? 32000 : 12000 },
          ...(schema ? { response_format: { type: "text", mime_type: "application/json", schema } } : {}),
        }),
        signal: AbortSignal.any([slow.signal, AbortSignal.timeout(120_000), ...(signal ? [signal] : [])]),
        cache: "no-store",
      }).catch((e) => { if (signal?.aborted) throw e; return null; }).finally(() => clearTimeout(timer));
      if (res?.ok) return { res, model };
      rest(model);
      if (!res) { status = 504; reason = ""; tried.push(`${model} slow`); dead.add(model); console.error("gemini", model, "slow"); continue; }
      status = res.status; reason = (await res.text()).slice(0, 600);
      console.error("gemini", model, status, reason.replace(/\s+/g, " ").slice(0, 300));
      if (/API_KEY_INVALID|API key/i.test(reason) || status === 401 || status === 403) throw new HttpError(503, "AI 키가 올바르지 않아요. GEMINI_API_KEY를 확인해 주세요.");
      tried.push(`${model} ${status}`);
      // 없는 모델이거나 무료 사용량이 끝난 모델은 이번 요청에서 다시 부르지 않는다. 요청이 잘못된 것이면 바로 멈춘다.
      if (status === 404 || status === 429) dead.add(model);
      else if (status < 500) break search;
    }
  }
  // 화면에는 보이지 않고 응답에만 담는 원인. 키처럼 보이는 글자는 지운다.
  const detail = `${tried.join(", ")} | ${(reason.match(/"message"\s*:\s*"([^"]{0,300})/)?.[1] ?? "").replace(/[\w.-]{24,}/g, "***")}`;
  throw tried.length > 0 && tried.every((t) => t.endsWith(" 429"))
    ? new HttpError(429, "지금 AI 무료 사용량이 가득 찼어요. 1분쯤 뒤에 다시 시도해 주세요.", detail)
    : new HttpError(502, status >= 500 ? "지금 AI 엔진을 쓰는 사람이 몰렸어요. 1분쯤 뒤에 다시 눌러 주세요." : "AI 엔진이 응답하지 않아요. 잠시 후 다시 시도해 주세요.", detail);
}

export async function askGemini(ask: Ask): Promise<string> {
  const data = await (await open(ask, false)).res.json() as { status?: string; steps?: { type?: string; content?: { type?: string; text?: string }[] }[] };
  const text = (data.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).map((c) => (c.type === "text" ? c.text ?? "" : "")).join("");
  if (data.status !== "completed" || !text) { console.error("gemini status", data.status); throw new HttpError(502, "AI가 분석을 끝내지 못했어요. 다시 시도해 주세요."); }
  return text;
}

// 구글이 보내는 조각에서 글자만 꺼낸다. 오래 멈추거나 끝까지 오지 않으면 오류를 낸다.
async function* words(res: Response, stop: AbortController) {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "", finished = false, begun = false;
  for (;;) {
    let idle: ReturnType<typeof setTimeout> | undefined;
    const stalled = new Promise<never>((_, no) => { idle = setTimeout(() => no(new Error("stalled")), begun ? PATIENCE * 2 : PATIENCE); });
    const read = reader.read();
    read.catch(() => {}); // 멈춰서 끊은 뒤에 늦게 오는 오류
    const { done, value } = await Promise.race([read, stalled]).catch((e) => { stop.abort(); throw e; }).finally(() => clearTimeout(idle));
    const lines = (rest + (value ?? "") + (done ? "\n" : "")).split(/\r?\n/);
    rest = lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === "[DONE]") continue;
      const e = JSON.parse(raw) as Event;
      if (e.event_type === "error" || e.error) throw new Error(e.error?.message ?? "stream error");
      if (e.event_type === "step.delta" && e.delta?.type === "text" && e.delta.text) { begun = true; yield e.delta.text; }
      if (e.event_type === "interaction.completed") finished = e.interaction?.status === "completed";
    }
    if (done) break;
  }
  if (!finished) throw new Error("incomplete");
}

// 첫 글자가 온 것을 확인하고 나서 화면으로 보낸다. 그 전에 멈추면 다른 모델로 다시 쓰고, 쓰는 도중에 끊기면 스트림 오류가 된다.
export async function streamGemini(ask: Omit<Ask, "schema" | "signal">): Promise<ReadableStream<Uint8Array>> {
  const encoder = new TextEncoder();
  for (let n = 0; n < 3; n++) {
    const stop = new AbortController(), { res, model } = await open({ ...ask, signal: stop.signal }, true), text = words(res, stop);
    let first: string;
    try {
      const got = await text.next();
      if (got.done) throw new Error("empty");
      first = got.value;
    } catch (e) { console.error("letter", model, e instanceof Error ? e.message : e); stop.abort(); rest(model); continue; }
    return new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(encoder.encode(first));
        try {
          for await (const t of text) controller.enqueue(encoder.encode(t));
          controller.close();
        } catch (e) {
          if (stop.signal.aborted && !(e instanceof Error && e.message === "stalled")) return;
          console.error("letter", e instanceof Error ? e.message : e);
          controller.error(e);
        }
      },
      cancel() { stop.abort(); },
    });
  }
  throw new HttpError(502, "지금 AI 엔진을 쓰는 사람이 몰렸어요. 1분쯤 뒤에 다시 눌러 주세요.");
}
