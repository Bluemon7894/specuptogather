import { LoginGate } from "@/components/auth";
import { Plan } from "@/components/plan";
export const metadata = { title: "내 자소서" };
export default function Page() {
  return <div className="calm wrap clip relative z-0 min-h-svh pb-40 pt-24 lg:pt-32"><LoginGate word="PORTFOLIO" title="마감일과 할 일을 한눈에 보세요"><Plan /></LoginGate></div>;
}
