import "server-only";
import { HttpError } from "./server-auth";

/* 구글 제미나이 Interactions API. 무료 등급의 Flash 모델만 쓰고, 붐비거나 막히면 이전 Flash로 한 번 더 시도한다.
   store: false 로 요청 내용이 구글 서버에 대화 기록으로 남지 않게 한다. */
const URL_ = "https://generativelanguage.googleapis.com/v1beta/interactions";
const MODELS = ["gemini-3.8-flash", "gemini-3.6-flash"];

type Ask = { system: string; input: string; schema?: unknown; signal?: AbortSignal };
type Event = { event_type?: string; delta?: { type?: string; text?: string }; interaction?: { status?: string }; error?: { message?: string } };

async function open({ system, input, schema, signal }: Ask, stream: boolean) {
  let status = 0, reason = "";
  for (const model of MODELS) {
    const res = await fetch(stream ? `${URL_}?alt=sse` : URL_, {
      method: "POST",
      headers: { "x-goog-api-key": process.env.GEMINI_API_KEY!.trim(), "Content-Type": "application/json", "Api-Revision": "2026-05-20" },
      body: JSON.stringify({
        model, system_instruction: system, input, store: false, stream,
        generation_config: { thinking_level: "low", max_output_tokens: 12000 },
        ...(schema ? { response_format: { type: "text", mime_type: "application/json", schema } } : {}),
      }),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(120_000)]) : AbortSignal.timeout(120_000),
      cache: "no-store",
    });
    if (res.ok) return res;
    status = res.status; reason = (await res.text()).slice(0, 600);
    console.error("gemini", model, status, reason.replace(/\s+/g, " ").slice(0, 300));
    if (/API_KEY_INVALID|API key/i.test(reason) || status === 401 || status === 403) throw new HttpError(503, "제미나이 키가 올바르지 않아요. GEMINI_API_KEY를 확인해 주세요.");
    if (status !== 404 && status !== 429 && status < 500) break;
  }
  // 화면에는 보이지 않고 응답에만 담는 원인. 키처럼 보이는 글자는 지운다.
  const detail = `${status} ${(reason.match(/"message"\s*:\s*"([^"]{0,300})/)?.[1] ?? "").replace(/[\w.-]{24,}/g, "***")}`;
  throw status === 429
    ? new HttpError(429, "지금 AI 무료 사용량이 가득 찼어요. 1분쯤 뒤에 다시 시도해 주세요.", detail)
    : new HttpError(502, "AI 서비스가 응답하지 않아요. 잠시 후 다시 시도해 주세요.", detail);
}

export async function askGemini(ask: Ask): Promise<string> {
  const data = await (await open(ask, false)).json() as { status?: string; steps?: { type?: string; content?: { type?: string; text?: string }[] }[] };
  const text = (data.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).map((c) => (c.type === "text" ? c.text ?? "" : "")).join("");
  if (data.status !== "completed" || !text) { console.error("gemini status", data.status); throw new HttpError(502, "AI가 분석을 끝내지 못했어요. 다시 시도해 주세요."); }
  return text;
}

// 응답이 시작되기 전의 오류는 여기서 던져지고, 도중에 끊기면 스트림 오류가 된다.
export async function streamGemini(ask: Omit<Ask, "schema" | "signal">): Promise<ReadableStream<Uint8Array>> {
  const stop = new AbortController(), res = await open({ ...ask, signal: stop.signal }, true);
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader(), encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        let rest = "", finished = false;
        for (;;) {
          const { done, value } = await reader.read();
          const lines = (rest + (value ?? "") + (done ? "\n" : "")).split(/\r?\n/);
          rest = lines.pop()!;
          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const raw = line.slice(5).trim();
            if (!raw || raw === "[DONE]") continue;
            const e = JSON.parse(raw) as Event;
            if (e.event_type === "error" || e.error) throw new Error(e.error?.message ?? "stream error");
            if (e.event_type === "step.delta" && e.delta?.type === "text" && e.delta.text) controller.enqueue(encoder.encode(e.delta.text));
            if (e.event_type === "interaction.completed") finished = e.interaction?.status === "completed";
          }
          if (done) break;
        }
        if (!finished) throw new Error("incomplete");
        controller.close();
      } catch (e) {
        console.error("letter", e instanceof Error ? e.message : e);
        controller.error(e);
      }
    },
    cancel() { stop.abort(); },
  });
}
