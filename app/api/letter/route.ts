import { prepare, toResponse, writeLetter } from "@/lib/ai";
export const maxDuration = 300;
export async function POST(req: Request) {
  try {
    const { job, profile, gaps } = await prepare(req);
    return new Response(await writeLetter(job, profile, gaps), {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return toResponse(e);
  }
}
