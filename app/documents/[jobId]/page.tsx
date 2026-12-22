import { LoginGate } from "@/components/auth";
import { LetterEditor } from "@/components/documents";
export const metadata = { title: "자소서 작성" };
export default async function Page({ params }: { params: Promise<{ jobId: string }> }) {
  return <div className="mx-auto max-w-3xl px-5 py-10"><LoginGate title="로그인하고 자소서를 이어서 쓰세요"><LetterEditor jobId={(await params).jobId} /></LoginGate></div>;
}
