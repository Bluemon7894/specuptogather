import { analyze, prepare, toResponse } from "@/lib/ai";
export const maxDuration = 300;
export async function POST(req: Request) {
  try {
    const { job, profile } = await prepare(req);
    return Response.json(await analyze(job, profile));
  } catch (e) {
    return toResponse(e);
  }
}
