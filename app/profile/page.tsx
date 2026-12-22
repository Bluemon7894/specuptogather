import { LoginGate } from "@/components/auth";
import { ProfileForm } from "@/components/profile-form";
export const metadata = { title: "내 스펙" };
export default function Page() {
  return <div className="mx-auto max-w-6xl px-5 pb-24 pt-14 lg:px-6 lg:pt-20"><LoginGate title="내 스펙을 등록해 보세요"><ProfileForm /></LoginGate></div>;
}
