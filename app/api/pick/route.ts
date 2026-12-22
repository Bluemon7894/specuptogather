import { pick, prepareUser, toResponse } from "@/lib/ai";
export const maxDuration = 300;
export async function POST(req: Request) {
  try {
    return Response.json(await pick((await prepareUser(req)).profile));
  } catch (e) {
    return toResponse(e);
  }
}
