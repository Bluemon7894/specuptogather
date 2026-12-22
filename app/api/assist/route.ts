import { assist, prepare, toResponse } from "@/lib/ai";
export const maxDuration = 300;
export async function POST(req: Request) {
  try {
    const { job, profile, help } = await prepare(req, true);
    return Response.json(await assist(job, profile, help!));
  } catch (e) {
    return toResponse(e);
  }
}
