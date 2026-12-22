import { LoginGate } from "@/components/auth";
import { Plan } from "@/components/plan";
export const metadata = { title: "내 자소서" };
export default function Page() {
  return <div className="calm wrap clip relative z-0 min-h-svh pb-40 pt-24 lg:pt-32"><LoginGate word="PORTFOLIO" title="당신의 자소서와 마감일을 챙겨 드려요"><Plan /></LoginGate></div>;
}
