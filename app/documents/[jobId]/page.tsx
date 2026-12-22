import { LoginGate } from "@/components/auth";
import { LetterEditor } from "@/components/documents";
export const metadata = { title: "자소서 작성" };
export default async function Page({ params }: { params: Promise<{ jobId: string }> }) {
  return <div className="calm wrap min-h-svh pb-40 pt-24 lg:pt-32 !max-w-[58rem]"><LoginGate word="PORTFOLIO" title="자소서를 이어서 쓰세요"><LetterEditor jobId={(await params).jobId} /></LoginGate></div>;
}
