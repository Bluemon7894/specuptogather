import { LoginGate } from "@/components/auth";
import { ProfileForm } from "@/components/profile-form";
export const metadata = { title: "내 스펙" };
export default function Page() {
  return <div className="tone-sun wrap min-h-svh pb-40 pt-24 lg:pt-32"><LoginGate word="SPEC" title="당신의 스펙을 알려 주세요"><ProfileForm /></LoginGate></div>;
}
