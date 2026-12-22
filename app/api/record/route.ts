import { readScan, toResponse } from "@/lib/ai";
export const maxDuration = 300;
export async function POST(req: Request) {
  try {
    return Response.json(await readScan(req));
  } catch (e) {
    return toResponse(e);
  }
}
