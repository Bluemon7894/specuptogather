import { interview, prepare, toResponse } from "@/lib/ai";
export const maxDuration = 300;
export async function POST(req: Request) {
  try {
    const { job, profile, letter } = await prepare(req);
    return Response.json(await interview(job, profile, letter));
  } catch (e) {
    return toResponse(e);
  }
}
