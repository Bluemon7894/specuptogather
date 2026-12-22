import { LoginGate } from "@/components/auth";
import { DocumentList } from "@/components/documents";
export const metadata = { title: "내 자소서" };
export default function Page() {
  return <div className="wrap clip relative z-0 min-h-svh pb-40 pt-24 lg:pt-32"><LoginGate word="LETTERS" title="내 자소서를 모아 보세요"><DocumentList /></LoginGate></div>;
}
