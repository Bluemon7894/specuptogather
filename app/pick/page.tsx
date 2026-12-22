import { LoginGate } from "@/components/auth";
import { Picks } from "@/components/picks";
export const metadata = { title: "추천 공고" };
export default function Page() {
  return <div className="calm wrap clip relative z-0 min-h-svh pb-40 pt-24 lg:pt-32"><LoginGate word="PICK" title="스펙에 맞는 공고를 골라 드려요"><Picks /></LoginGate></div>;
}
