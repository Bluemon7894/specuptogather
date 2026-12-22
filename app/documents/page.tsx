import { LoginGate } from "@/components/auth";
import { DocumentList } from "@/components/documents";
export const metadata = { title: "내 자소서" };
export default function Page() {
  return <div className="mx-auto max-w-3xl px-5 py-10"><LoginGate title="로그인하고 자소서를 모아 보세요"><DocumentList /></LoginGate></div>;
}
